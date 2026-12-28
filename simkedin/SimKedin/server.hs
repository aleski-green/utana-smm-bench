{- cabal:
build-depends: base, case-insensitive, template-haskell, aeson >= 2, bytestring, containers, directory, filepath, text,
               time, mtl, wai, warp, wai-extra >= 3.1.14, http-types, network, network-uri,
               cookie, cryptohash-sha256, entropy, memory, base16-bytestring,
               base64-bytestring, toml-reader >= 0.3, vector, unicode-transforms
ghc-options: -threaded -O0
-}
{-# LANGUAGE OverloadedStrings, TemplateHaskell #-}
module Main where

import Control.Concurrent.MVar
import Control.Exception (Exception, catch, throwIO, IOException)
import Control.Monad (foldM, forM_, unless, when)
import Control.Monad.State.Strict (StateT, get, put, modify, gets, lift, runStateT)
import qualified Crypto.Hash.SHA256 as SHA
import Data.Aeson (Value(..), encode, decodeStrict', toJSON, fromJSON, Result(..))
import qualified Data.Aeson.Key as Key
import qualified Data.Aeson.KeyMap as KM
import qualified Data.ByteArray as BA
import qualified Data.ByteString as BS
import qualified Data.ByteString.Lazy as BL
import qualified Data.ByteString.Base16 as Hex
import qualified Data.ByteString.Base64 as Base64
import qualified Data.CaseInsensitive as CI
import Data.Char (isAscii, isAlphaNum, isDigit)
import Data.IORef
import Data.List (find, sortOn, partition, transpose)
import qualified Data.Map.Strict as Map
import Data.Maybe (fromMaybe, mapMaybe, isJust, listToMaybe)
import Data.Ord (Down(..))
import Data.Text (Text)
import qualified Data.Text as T
import qualified Data.Text.Encoding as TE
import qualified Data.Text.Encoding.Error as TE
import qualified Data.Text.IO as TextIO
import Data.Text.Normalize (normalize, NormalizationMode(NFKD))
import Data.Time hiding (utc)
import Data.Time.Clock.POSIX
import qualified Data.Vector as V
import qualified Language.Haskell.TH as TH
import qualified Language.Haskell.TH.Syntax as TH
import Network.HTTP.Types
import qualified Network.Socket as Socket
import Network.URI (parseURI, uriAuthority, uriRegName, uriPort, uriScheme)
import Network.Wai
import qualified Network.Wai.Handler.Warp as Warp
import Network.Wai.Middleware.Gzip (gzip, defaultGzipSettings, gzipCheckMime)
import qualified Network.Wai.Parse as Form
import System.Directory
import System.Entropy (getEntropy)
import System.Environment (lookupEnv)
import System.FilePath (combine, joinPath, takeDirectory)
import System.Info (os)
import System.IO (hFlush, stdout, stderr)
import Text.Read (readMaybe)
import qualified TOML
import Web.Cookie (parseCookies)

-- Bind TOML names once at build time. Missing constants become compile errors.
$(do
  source <- TH.location
  let file = combine (takeDirectory (TH.loc_filename source)) "server.toml"
  TH.addDependentFile file
  contents <- TH.runIO (TextIO.readFile file)
  let decodeTable (Right (TOML.Table sections)) = pure sections
      decodeTable other = fail (show other)
  sections <- decodeTable (TOML.decode contents)
  let pairs = concat [Map.toList table | TOML.Table table <- Map.elems sections]
  let binding (name, value) = do
        let key = TH.mkName (T.unpack name)
        let define typ expr = sequence [TH.sigD key typ, TH.valD (TH.varP key) (TH.normalB expr) []]
        case value of
          TOML.Integer n -> define [t| Int |] (TH.litE (TH.integerL n))
          TOML.String s -> define [t| Text |] (TH.stringE (T.unpack s))
          TOML.Array xs -> do
            let texts = [TH.stringE (T.unpack s) | TOML.String s <- xs]
            unless (length texts == length xs) (fail (T.unpack name))
            define [t| [Text] |] (TH.listE texts)
          _ -> fail (T.unpack name)
  declarations <- mapM binding pairs
  pure (concat declarations))

-- Domain
type RecordId = Text
type ApplicationId = RecordId
type IdentifierPrefix = Text
type ActivityKind = Text
type ImagePrefix = Text
type SimulationName = Text
type SimulationNumber = Int
type RoleName = Text
type Label = Text
type FieldValue = Text
type FieldNumber = Int
type DatePattern = Text
type DateText = Text
type DubaiTime = DateText
type HeaderValue = Text
type HeaderLabel = Text
type EnvironmentKey = Text
type EnvironmentValue = Text
type DataDirectory = FilePath
type DataFile = FilePath
type ClockFile = FilePath
type Port = Int
type ActorId = RecordId
type SimulationId = RecordId
type PostId = RecordId
type CommentId = RecordId
type JobId = RecordId
type InvitationId = RecordId
type Slug = Text
type Token = Text
type Timestamp = Int
type Duration = Int
type Revision = Int
type Epoch = Int
type Count = Int
type MessageText = Text
type FailureReason = Text
type Field = Text
type Document = Value
type Job = Document
type Profile = Document
type Member = Document
type Post = Document
type Comment = Document
type Invitation = Document
type Message = Document
type Payload = Document
type ActionResult = Document
type View = Document
type Html = Text
type Route = Text
type PasswordHash = BS.ByteString
type FileBytes = BS.ByteString
type Address = Text
type FormFields = [(Field, FieldValue)]

data Role = Admin | User | Simulant deriving (Eq, Ord, Show)
data Actor = Ali | Person ActorId | Company ActorId deriving (Eq, Show)
data Mode = Portal | Standalone deriving Eq
data StatusOfWorld = Running | Paused Timestamp deriving Eq
data Clock = Realtime | Fixed Timestamp

data Simulation = Simulation
  { simId :: SimulationId
  , simName :: SimulationName
  , simNumber :: SimulationNumber
  , simStatus :: StatusOfWorld
  , pausedDuration :: Duration
  , created :: DateText
  }

data Direction = Forward | Rewind deriving Eq
data JumpPlan = JumpPlan SimulationId Timestamp Direction Revision Token
type ProfileVersion = Text
data ProfileEdit = ProfileEdit Actor ProfileVersion Profile Token
data Session = Session
  { role :: Role
  , selected :: Maybe SimulationId
  , identity :: Maybe Actor
  , expires :: Timestamp
  , pendingJump :: Maybe JumpPlan
  , pendingEdit :: Maybe ProfileEdit
  }
data Attempt = Attempt Count Timestamp
data Server = Server
  { directory :: DataDirectory
  , clockPath :: ClockFile
  , mode :: Mode
  , secure :: Bool
  , passwords :: Map.Map Role PasswordHash
  , sessions :: IORef (Map.Map Token Session)
  , attempts :: IORef (Map.Map Address Attempt)
  , registry :: IORef [Simulation]
  , starter :: World
  , assets :: Document
  , queue :: MVar ()
  }

-- Keep unknown S1 fields intact, including UI fixtures and uploaded images.
data World = World
  { profile :: Profile
  , people :: [Member]
  , companies :: [Member]
  , posts :: [Post]
  , scheduled :: [Post]
  , messages :: [Message]
  , invitations :: [Invitation]
  , timeline :: Timeline
  , extras :: Document
  }

data Failure = Failure Status FailureReason deriving Show
instance Exception Failure

type Sim a = StateT World (Either Failure) a

actorId :: Actor -> ActorId
actorId Ali = kMe
actorId (Person key) = key
actorId (Company key) = key

actorKind :: Actor -> Field
actorKind (Company _) = kCompany
actorKind _ = kPerson

roleName :: Role -> RoleName
roleName Admin = kAdmin
roleName Simulant = kSimulant
roleName User = kUser

-- JSON boundary
type Fields = [(Field, Value)]

pack :: Show a => a -> Text
pack value = T.pack (show value)

utf8 :: Text -> FileBytes
utf8 = TE.encodeUtf8

decodeText :: FileBytes -> Text
decodeText = TE.decodeUtf8With TE.lenientDecode

asText :: Value -> FieldValue
asText (String value) = value
asText Null = T.empty
asText value = decodeText (BL.toStrict (encode value))

entries :: Document -> Fields
entries (Object row) = Map.toList (KM.toMapText row)
entries _ = []

record :: Fields -> Document
record values = Object (KM.fromMapText (Map.fromList values))

field :: Document -> Field -> Value
field (Object row) key = fromMaybe Null (KM.lookup (Key.fromText key) row)
field _ _ = Null

has :: Document -> Field -> Bool
has (Object row) key = KM.member (Key.fromText key) row
has _ _ = False

txt :: Document -> Field -> FieldValue
txt row key = asText (field row key)

asInt :: Value -> Maybe FieldNumber
asInt value = case fromJSON value of
  Success n -> Just n
  Error _ -> Nothing

num :: Document -> Field -> FieldNumber
num row key = fromMaybe emptyCount (asInt (field row key))

flag :: Document -> Field -> Bool
flag row key = field row key == Bool True

items :: Document -> Field -> [Value]
items row key = case field row key of
  Array xs -> V.toList xs
  _ -> []

set :: Field -> Value -> Document -> Document
set key value (Object row) = Object (KM.insert (Key.fromText key) value row)
set key value _ = record [(key,value)]

patch :: Document -> Fields -> Document
patch row changes = foldl change row changes
  where change current (key,value) = set key value current

without :: [Field] -> Document -> Document
without keys (Object row) = Object (foldr remove row keys)
  where remove key = KM.delete (Key.fromText key)
without _ row = row

changeList :: Field -> ([Value] -> [Value]) -> Document -> Document
changeList key f row = set key (toJSON (f (items row key))) row

identifier :: Document -> RecordId
identifier row = txt row kId

byId :: RecordId -> [Document] -> Maybe Document
byId key rows = find (\row -> identifier row == key) rows

replaceById :: Document -> [Document] -> [Document]
replaceById updated = map replace
  where replace row = if identifier row == identifier updated then updated else row

fallback :: Text -> Text -> Text
fallback value other = if T.null value then other else value

worldFrom :: Document -> World
worldFrom row = World
  (field row kProfile) (items row kPeople) (items row kCompanies)
  (items row kPosts) (items row kScheduled) (items row kMessages)
  (items row kInvitations) (decodeTimeline (field row kTimeline))
  (without [kProfile,kPeople,kCompanies,kPosts,kScheduled,kMessages,kInvitations,kTimeline,kClock] row)

worldData :: World -> Document
worldData world = patch (extras world)
  [(kProfile,profile world),(kPeople,toJSON (people world)),(kCompanies,toJSON (companies world)),
   (kPosts,toJSON (posts world)),(kScheduled,toJSON (scheduled world)),
   (kMessages,toJSON (messages world)),(kInvitations,toJSON (invitations world))]

worldValue :: World -> Document
worldValue world =
  let row = worldData world
      meta = encodeTimeline (timeline world)
  in if meta == Null then row else set kTimeline meta row


-- Time and history. Session expiry always uses real time.
realTime :: IO Timestamp
realTime = do
  now <- getPOSIXTime
  pure (floor (now * fromIntegral millis))

utc :: Timestamp -> UTCTime
utc time = posixSecondsToUTCTime (fromIntegral time / fromIntegral millis)

format :: FormatTime a => DatePattern -> a -> DateText
format patternText value = T.pack (formatTime defaultTimeLocale (T.unpack patternText) value)

iso :: Timestamp -> DateText
iso time = format isoFormat (utc time)

dubai :: Timestamp -> DubaiTime
dubai time = format localFormat (utcToLocalTime (minutesToTimeZone dubaiMinutes) (utc time))

parseDubai :: DubaiTime -> Maybe Timestamp
parseDubai value = do
  let parse fmt = parseTimeM True defaultTimeLocale (T.unpack fmt) (T.unpack value)
  local <- listToMaybe (mapMaybe parse [localFormat,minuteFormat])
  let instant = localTimeToUTC (minutesToTimeZone dubaiMinutes) local
  pure (floor (utcTimeToPOSIXSeconds instant * fromIntegral millis))

timestamp :: Value -> Timestamp
timestamp (String raw) = case fromJSON (String raw) of
  Success time -> floor (utcTimeToPOSIXSeconds time * fromIntegral millis)
  Error _ -> unixEpoch
timestamp value = fromMaybe unixEpoch (asInt value)

dated :: Field -> Timestamp -> Document -> Bool
dated key now row = timestamp (field row key) <= now

readClock :: ClockFile -> IO Timestamp
readClock file = do
  source <- TextIO.readFile file
  let parsed = case TOML.decode source of
        Right (TOML.Table table) -> Map.lookup kNow table
        _ -> Nothing
  clock <- case parsed of
    Just (TOML.String value) | value == kRealtime -> pure Realtime
    Just (TOML.Integer value) | abs value <= toInteger (div maxTimestamp millis) ->
      pure (Fixed (fromInteger value * millis))
    _ -> reject status503 invalidClock
  case clock of
    Realtime -> realTime
    Fixed t -> pure t

simulationTime :: Simulation -> Timestamp -> World -> Timestamp
simulationTime sim time world =
  let base = case simStatus sim of
        Running -> time
        Paused at -> at
  in base - pausedDuration sim + clockOffset (timeline world)

data Timeline = Timeline
  { clockOffset  :: Duration
  , timeEpoch    :: Epoch
  , timeRevision :: Revision
  , history      :: [Change]
  }

data Change = Change
  { changedAt  :: Timestamp
  , operations :: [Undo]
  }

type Path = [Value]
data Undo = Restore Path Value | Remove Path | Splice Path Count Count [Value]

decodeTimeline :: Document -> Timeline
decodeTimeline meta =
  let decodeChange row = Change (num row kAt) (map decodeUndo (items row kOps))
      past = map decodeChange (items meta kHistory)
  in Timeline (num meta kOffset) (num meta kEpoch) (num meta kRevision) past

encodeTimeline :: Timeline -> Document
encodeTimeline meta =
  let encodeChange change = record [(kAt,toJSON (changedAt change)),(kOps,toJSON (map encodeUndo (operations change)))]
      past = map encodeChange (history meta)
      shifted = [(kEpoch,toJSON (timeEpoch meta)),(kOffset,toJSON (clockOffset meta))]
      fieldsToSave = [(kRevision,toJSON (timeRevision meta)),(kHistory,toJSON past)]
  in if timeRevision meta == emptyCount && timeEpoch meta == emptyCount && null past && clockOffset meta == noPause
     then Null
     else record (fieldsToSave ++ if timeEpoch meta == emptyCount && clockOffset meta == noPause then [] else shifted)

encodeUndo :: Undo -> Document
encodeUndo operation = case operation of
  Restore path value -> record [(kPath,toJSON path),(kValue,value)]
  Remove path -> record [(kPath,toJSON path),(kRemove,Bool True)]
  Splice path index count values ->
    record [(kPath,toJSON path),(kSplice,toJSON [index,count]),(kItems,toJSON values)]

decodeUndo :: Document -> Undo
decodeUndo row =
  let path = items row kPath
      index x = fromMaybe emptyCount (asInt x)
  in case items row kSplice of
    [start,count] -> Splice path (index start) (index count) (items row kItems)
    _ | flag row kRemove -> Remove path
    _ -> Restore path (field row kValue)

diff :: Path -> Value -> Value -> [Undo]
diff path old new
  | old == new = []
  | otherwise = case (old,new) of
      (Object left,Object right) ->
        let compareKey key =
              let sub = path ++ [String (Key.toText key)]
              in case (KM.lookup key left, KM.lookup key right) of
                (Nothing, _) -> [Remove sub]
                (Just value, Nothing) -> [Restore sub value]
                (Just before, Just after) -> diff sub before after
        in concatMap compareKey (KM.keys (KM.union left right))
      (Array left,Array right)
        | V.length left == V.length right ->
          concat [diff (path ++ [toJSON i]) a b | (i,(a,b)) <- zip [firstIndex..] (V.toList (V.zip left right))]
        | otherwise ->
          let prefix a b = length (takeWhile (uncurry (==)) (zip a b))
              start = prefix (V.toList left) (V.toList right)
              a = V.toList (V.drop start left)
              b = V.toList (V.drop start right)
              end = prefix (reverse a) (reverse b)
          in [Splice path start (length b - end) (take (length a - end) a)]
      _ -> [Restore path old]

undo :: Document -> Undo -> Document
undo row operation =
  let path = case operation of
        Restore p _ -> p
        Remove p -> p
        Splice p _ _ _ -> p
  in restore path row
  where
    restore [] value = case operation of
      Restore _ original -> original
      Splice _ index count old ->
        let xs = case value of
              Array vs -> V.toList vs
              _ -> []
        in toJSON (take index xs ++ old ++ drop (index+count) xs)
      Remove _ -> Null
    restore [String key] value | Remove _ <- operation = without [key] value
    restore (String key:rest) value = set key (restore rest (field value key)) value
    restore (index:rest) (Array xs) =
      let i = fromMaybe firstIndex (asInt index)
      in case V.indexM xs i of
           Nothing -> Array xs
           Just old -> Array (V.update xs (V.singleton (i,restore rest old)))
    restore _ value = value

trackChanges :: Timestamp -> World -> World -> World
trackChanges now before after =
  let ops = diff [] (worldData before) (worldData after)
      meta = timeline before
      updated = meta {history = history meta ++ [Change now ops],timeRevision = timeRevision meta + stepSize}
  in if null ops then after else after {timeline = updated}

prune :: Timestamp -> World -> World
prune target world =
  let keep = dated kAt target
      cleanReactions row = if has row kMemberReactions then changeList kMemberReactions (filter keep) row else row
      cleanPost row = cleanReactions (changeList kComments (\cs -> map cleanReactions (filter keep cs)) row)
      keepSchedule p = dated (if has p kCreatedAt then kCreatedAt else kAt) target p
      visible = map cleanPost (filter keep (posts world))
      future = map cleanPost (filter keepSchedule (scheduled world))
      postIds = map identifier (visible ++ future)
      keepLink row = keep row && (T.null (txt row kPost) || elem (txt row kPost) postIds)
      remaining = filter keep (invitations world)
      pending i = txt i kStatus == kPending
      repair person = if txt person kConnection == kPending && notElem (identifier person) (map (\i -> txt i kPerson) (filter pending remaining))
                      then set kConnection (String kNone) person else person
      jobs = filter (dated kPostedAt target) (items (extras world) kJobs)
      jobIds = map identifier jobs
      linked a = keep a && elem (txt a kJob) jobIds
      trim row (key,test) = if has row key then changeList key (filter test) row else row
      clean = foldl trim (set kJobs (toJSON jobs) (extras world))
        [(kActivity,keepLink),(kNotifications,keep),(kSavedJobs,\j -> elem (asText j) jobIds),
         (kHiddenPosts,\p -> elem (asText p) postIds),(kApplications,linked),(kApplicationDrafts,linked)]
  in world { posts = visible, scheduled = future, messages = filter keepLink (messages world),
             invitations = remaining, people = map repair (people world), companies = map repair (companies world), extras = clean }

jump :: Timestamp -> Timestamp -> World -> (World, Count)
jump now target world =
  let meta = timeline world
      later entry = target < now && changedAt entry > target
      (future,past) = span later (reverse (history meta))
      revert row entry = foldl undo row (operations entry)
      original = foldl revert (worldData world) future
      base = (worldFrom original) {timeline = meta {history = reverse past}}
      result = if target < now then trackChanges target base (prune target base) else world
      updated = (timeline result)
        { clockOffset = clockOffset meta + target - now
        , timeEpoch = timeEpoch meta + stepSize
        , timeRevision = timeRevision meta + stepSize
        }
  in (result {timeline = updated},length future)


-- Commands
data Reaction = Like | Celebrate | Support | Love | Insightful | Funny deriving (Eq,Show,Read)
data CommentOp = Edit | Delete | ToggleLike | SetReaction | Report | Feedback | Hide | Unhide | FollowAuthor | Block
  deriving Eq

data Action
  = UpdateProfile Payload | UpdateImage Payload
  | SaveJob JobId | ApplicationNote ApplicationId MessageText | SaveApplication Payload
  | DiscardApplication JobId | Apply Payload
  | SaveDraft Payload | DiscardDraft | Publish
  | Invite ActorId MessageText | AcceptInvite InvitationId | Withdraw ActorId | Follow ActorId
  | React PostId (Maybe Reaction) | AddComment PostId Payload | CommentOption PostId CommentId CommentOp Payload
  | HidePost PostId | UnhidePost PostId | SendMessage ActorId Payload | Repost PostId MessageText

parseAction :: Document -> Either Failure Action
parseAction input = do
  let p = field input kPayload
  let key = identifier p
  let body = txt p kText
  let post = txt p kPost
  let options = [(cmdCommentEdit,Edit),(cmdCommentDelete,Delete),(cmdCommentLike,ToggleLike),
                 (cmdCommentReact,SetReaction),(cmdCommentReport,Report),(cmdCommentFeedback,Feedback),
                 (cmdCommentHide,Hide),(cmdCommentUnhide,Unhide),(cmdFollowCommentAuthor,FollowAuthor),(cmdCommentBlock,Block)]
  let readOption = do
        op <- required labelUnknownCommentOption (lookup (txt p kOperation) options)
        pure (CommentOption post (txt p kComment) op p)
  let readReaction = do
        kind <- if has p kReaction && field p kReaction == Null then pure Nothing
                else do
                  reaction <- parseReaction p
                  pure (Just reaction)
        pure (React post kind)
  let actions =
        [(kProfile,pure (UpdateProfile p)),(cmdProfileImage,pure (UpdateImage p)),
         (cmdSaveJob,pure (SaveJob key)),(cmdApplicationNote,pure (ApplicationNote key body)),
         (cmdSaveApplication,pure (SaveApplication p)),(cmdDiscardApplication,pure (DiscardApplication (txt p kJob))),
         (kApply,pure (Apply p)),(kDraft,pure (SaveDraft p)),(cmdDiscardDraft,pure DiscardDraft),
         (kPublish,pure Publish),(kInvite,pure (Invite (txt p kPerson) (txt p kNote))),
         (cmdAcceptInvite,pure (AcceptInvite key)),(kWithdraw,pure (Withdraw (txt p kPerson))),
         (kFollow,pure (Follow (txt p kCompany))),(kReact,readReaction),(kComment,pure (AddComment post p)),
         (cmdCommentOption,readOption),(cmdHidePost,pure (HidePost post)),(cmdUnhidePost,pure (UnhidePost post)),
         (cmdSendMessage,pure (SendMessage (txt p kRecipient) p)),(kRepost,pure (Repost post body))]
  action <- required labelUnknownAction (lookup (txt input kAction) actions)
  action

parseReaction :: Payload -> Either Failure Reaction
parseReaction p = required labelUnknownReaction (readMaybe (T.unpack (txt p kReaction)))

required :: FailureReason -> Maybe a -> Either Failure a
required reason value = maybe (Left (Failure status400 reason)) Right value

allowed :: Actor -> Action -> Bool
allowed Ali _ = True
allowed _ action = case action of
  SaveDraft {} -> True
  DiscardDraft -> True
  Publish -> True
  React {} -> True
  AddComment {} -> True
  Invite {} -> True
  AcceptInvite {} -> True
  Withdraw {} -> True
  SendMessage {} -> True
  CommentOption _ _ op _ -> elem op [ToggleLike,SetReaction]
  _ -> False

require :: Bool -> FailureReason -> Sim ()
require ok reason = unless ok (lift (Left (Failure status400 reason)))

need :: FailureReason -> Maybe a -> Sim a
need reason value = lift (required reason value)

units :: Text -> Count
units value = div (BS.length (TE.encodeUtf16LE value)) utf16Width

updateExtras :: (Document -> Document) -> Sim ()
updateExtras change = modify (\w -> w {extras = change (extras w)})

nextId :: IdentifierPrefix -> Sim Value
nextId prefix = do
  row <- gets extras
  let n = num row kSeq + stepSize
  updateExtras (set kSeq (toJSON n))
  pure (String (T.append prefix (pack n)))

authorship :: Actor -> Fields
authorship Ali = [(kAuthor,String (actorId Ali))]
authorship actor = [(kAuthor,String (actorId actor)),(kAuthorType,String (actorKind actor))]

memberFor :: ActorId -> World -> Maybe Member
memberFor key w = byId key (people w ++ companies w)

saveMember :: Member -> Sim ()
saveMember member = modify (\w -> w {people = replaceById member (people w),companies = replaceById member (companies w)})

findPost :: PostId -> Timestamp -> Sim Post
findPost key now = do
  w <- get
  let due = filter (dated kSchedule now) (scheduled w)
  post <- need labelPostUnavailable (byId key (posts w ++ due))
  require (flag post kAvailable) labelPostUnavailable
  pure post

savePost :: Post -> Sim ()
savePost post = modify (\w -> w {posts = replaceById post (posts w),scheduled = replaceById post (scheduled w)})

validateMentions :: Payload -> Sim Value
validateMentions p = do
  w <- get
  let candidates = people w ++ companies w ++ [set kId (field (profile w) kSlug) (profile w)]
  let body = TE.encodeUtf16LE (txt p kText)
  let check (end,acc) mention = do
        member <- need labelInvalidMention (byId (identifier mention) candidates)
        start <- need labelInvalidMention (asInt (field mention kStart))
        let name = txt member kName
        require (start >= end && start <= units (txt p kText) &&
                 BS.isPrefixOf (TE.encodeUtf16LE name) (BS.drop (start * utf16Width) body)) labelInvalidMention
        let valid = record [(kId,field mention kId),(kStart,toJSON start)]
        pure (start + units name,valid:acc)
  require (not (has p kMentions) || field p kMentions == toJSON (items p kMentions)) labelInvalidMentions
  (_,mentions) <- foldM check (firstIndex,[]) (items p kMentions)
  pure (toJSON (reverse mentions))

setDraft :: Actor -> Value -> Sim ()
setDraft Ali draft = updateExtras (set kDraft draft)
setDraft actor draft = updateExtras (\e -> set kNpcDrafts (set (actorId actor) draft (field e kNpcDrafts)) e)

publish :: Actor -> Timestamp -> Sim ActionResult
publish actor now = do
  e <- gets extras
  let draft = if actor == Ali then field e kDraft else field (field e kNpcDrafts) (actorId actor)
  require (not (T.null (T.strip (txt draft kText)))) labelWriteAPostFirst
  let later = not (T.null (txt draft kSchedule))
  when later (require (timestamp (field draft kSchedule) > now) futureSchedule)
  key <- nextId prefixPost
  let at = if later then field draft kSchedule else String (iso now)
  let org = case actor of
        Company cid -> [(kCompany,String cid)]
        _ -> []
  let post = patch draft (authorship actor ++ org ++
        [(kId,key),(kAt,at),(kReaction,Null),(kComments,Array V.empty),(kAvailable,Bool True)])
  w <- get
  if later
    then put w {scheduled = scheduled w ++ [set kCreatedAt (String (iso now)) post]}
    else put w {posts = post : posts w}
  setDraft actor Null
  pure (record [(kId,key)])

myReaction :: Actor -> Document -> Value
myReaction Ali row = field row kReaction
myReaction actor row =
  let mine r = txt r kAuthor == actorId actor
  in maybe Null (\r -> field r kKind) (find mine (items row kMemberReactions))

setReaction :: Actor -> Timestamp -> Maybe Reaction -> Document -> Document
setReaction actor now kind row =
  let other r = txt r kAuthor /= actorId actor
      reaction = maybe Null (\r -> String (pack r)) kind
      entry = record (authorship actor ++ [(kKind,reaction),(kAt,String (iso now))])
      updated = filter other (items row kMemberReactions) ++ [entry | isJust kind]
  in if actor == Ali then set kReaction reaction row else set kMemberReactions (toJSON updated) row

commentKey :: Count -> Comment -> CommentId
commentKey i c = fallback (identifier c) (T.append prefixLegacy (pack i))

addComment :: Actor -> Timestamp -> PostId -> Payload -> Sim ()
addComment actor now key p = do
  post <- findPost key now
  let body = txt p kText
  let image = field p kImage
  let parent = txt p kParent
  let comments = items post kComments
  require (not (T.null (T.strip body)) || image /= Null) missingComment
  when (image /= Null) (require (validImage image && units (txt image kData) <= maxCommentImage) labelInvalidCommentImage)
  let available (i,c) = commentKey i c == parent && not (flag c kHidden)
  require (T.null parent || any available (zip [firstIndex..] comments)) labelCommentUnavailable
  mentions <- validateMentions p
  cid <- nextId prefixComment
  let content = [(kText,String body),(kAt,String (iso now))]
  let comment = record (authorship actor ++ content ++ [(kId,cid),(kMentions,mentions)] ++
                  [(kImage,image) | image /= Null] ++ [(kParent,String parent) | not (T.null parent)])
  savePost (set kComments (toJSON (comments ++ [comment])) post)
  when (actor == Ali) (addActivity kComment key content)

addActivity :: ActivityKind -> PostId -> Fields -> Sim ()
addActivity kind key content = do
  aid <- nextId prefixActivity
  let activity = record ([(kId,aid),(kKind,String kind),(kPost,String key)] ++ content)
  updateExtras (changeList kActivity (\rows -> rows ++ [activity]))

commentOption :: Actor -> Timestamp -> PostId -> CommentId -> CommentOp -> Payload -> Sim ()
commentOption actor now key cid op p = do
  post <- findPost key now
  let comments = zip [firstIndex..] (items post kComments)
  let match (i,c) = commentKey i c == cid
  (_,c) <- need labelCommentUnavailable (find match comments)
  let mine = txt c kAuthor == actorId Ali
  let body = T.strip (txt p kText)
  let react kind = setReaction actor now kind (if actor == Ali then without [kLiked] c else c)
  let authorChange f = do
        w <- get
        person <- need labelMemberUnavailable (memberFor (txt c kAuthor) w)
        saveMember (f person)
        pure c
  updated <- case op of
    Edit -> do
      require (mine && not (T.null body)) labelCannotEditThisComment
      pure (patch c [(kText,String body),(kMentions,Array V.empty)])
    Delete -> do
      require mine labelCannotDeleteThisComment
      pure (set kHidden (Bool True) c)
    ToggleLike -> do
      let liked = myReaction actor c /= Null || (actor == Ali && flag c kLiked)
      pure (react (if liked then Nothing else Just Like))
    SetReaction -> do
      kind <- lift (parseReaction p)
      pure (react (Just kind))
    Report -> pure (set kReported (Bool True) c)
    Feedback -> pure (set kFeedback (String kAi) c)
    Hide -> pure (set kHidden (Bool True) c)
    Unhide -> do
      require (not mine) labelCannotRestoreADeletedComment
      pure (set kHidden (Bool False) c)
    FollowAuthor -> authorChange toggleFollow
    Block -> authorChange (set kBlocked (Bool True))
  let result = [if match pair then updated else snd pair | pair <- comments]
  savePost (set kComments (toJSON result) post)

toggleFollow :: Member -> Member
toggleFollow member = set kFollowing (Bool (not (flag member kFollowing))) member

imagePrefix :: Document -> ImagePrefix
imagePrefix image = T.concat [dataPrefix,txt image kType,base64Delimiter]

validImage :: Document -> Bool
validImage image =
  T.isPrefixOf imageMimePrefix (txt image kType) && not (T.null (T.strip (txt image kName))) &&
  T.isPrefixOf (imagePrefix image) (txt image kData)


-- Network and messaging
sender :: Document -> ActorId
sender row = fallback (txt row kSender) (actorId Ali)

recipient :: Document -> ActorId
recipient row = fallback (txt row kRecipient) (txt row kPerson)

invite :: Actor -> Timestamp -> ActorId -> MessageText -> Sim ()
invite actor now target note = do
  w <- get
  let peer = if actor == Ali then target else actorId actor
  require (actor == Ali || target == actorId Ali) chooseUser
  member <- need labelProfileNotFound (memberFor peer w)
  require (actor /= Ali || field member kCanInvite /= Bool False) invitesDisabled
  require (elem (txt member kConnection) [T.empty,kNone]) duplicateInvitation
  let limits = field (extras w) kLimits
  let size = num limits kNoteLength
  require (units note <= size) (T.concat [noteLengthPrefix,pack size,noteLengthSuffix])
  when (actor == Ali && not (T.null note)) (do
    let remaining = num limits kNotes
    require (remaining > emptyCount) noteLimitReached
    updateExtras (set kLimits (set kNotes (toJSON (remaining-stepSize)) limits)))
  key <- nextId prefixInv
  let invitation = record [(kId,key),(kPerson,String peer),(kSender,String (actorId actor)),
        (kRecipient,String target),(kNote,String note),(kStatus,String kPending),(kAt,String (iso now))]
  saveMember (set kConnection (String kPending) member)
  modify (\world -> world {invitations = invitations world ++ [invitation]})

data InvitationChange = Accept InvitationId | Cancel ActorId

respondInvitation :: Actor -> InvitationChange -> Sim ()
respondInvitation actor change = do
  w <- get
  let owns i = case change of
        Accept key -> recipient i == actorId actor && identifier i == key
        Cancel key -> sender i == actorId actor && recipient i == key
  let accept = case change of
        Accept _ -> True
        Cancel _ -> False
  let pending i = txt i kStatus == kPending && owns i
  i <- need labelNoPendingInvitation (find pending (invitations w))
  member <- need labelProfileNotFound (memberFor (txt i kPerson) w)
  let updated = set kStatus (String (if accept then kAccepted else kWithdrawn)) i
  put w {invitations = replaceById updated (invitations w)}
  saveMember (set kConnection (String (if accept then kConnected else kNone)) member)

sendMessage :: Actor -> Timestamp -> ActorId -> Payload -> Sim ()
sendMessage actor now target p = do
  w <- get
  let owner = actorId actor
  let company = isJust (byId target (companies w))
  if actor == Ali
    then require (isJust (memberFor target w)) chooseRecipient
    else require (target == actorId Ali) chooseUser
  let body = T.strip (txt p kText)
  let topic = txt p kTopic
  let shared = txt p kPost
  let matches m = elem (sender m,recipient m) [(owner,target),(target,owner)]
  let first = not (any matches (messages w))
  when (company && (first || not (T.null topic)))
    (require (elem topic messageTopics && units body >= topicMinimum && units body <= topicMaximum)
      invalidTopic)
  require (not (T.null body && T.null shared)) emptyMessage
  unless (T.null shared) (do
    _ <- findPost shared now
    pure ())
  key <- nextId prefixMessage
  let message = record [(kId,key),(kSender,String owner),(kRecipient,String target),
        (kTopic,String topic),(kPost,if T.null shared then Null else String shared),
        (kText,String body),(kAt,String (iso now))]
  modify (\world -> world {messages = messages world ++ [message]})

-- Ali's profile and applications
updateProfile :: Payload -> Sim ()
updateProfile p = do
  let allowedKey (key,_) = elem key profileFields
  require (all allowedKey (entries p)) labelUnknownProfileField
  let headline = T.strip (txt p kHeadline)
  when (has p kHeadline) (require (not (T.null headline) && units (txt p kHeadline) <= headlineLimit) invalidHeadline)
  require (units (txt p kAbout) <= aboutLimit) labelAboutIsTooLong
  w <- get
  let updated = patch (profile w) (entries p)
  let middle = txt updated kAdditionalName
  let extra = if T.null middle then T.empty else T.concat [openParenthesis,middle,closeParenthesis]
  let name = T.concat [txt updated kFirstName,extra,space,txt updated kLastName]
  put w {profile = set kName (String name) updated}

updateImage :: Payload -> Sim ()
updateImage p = do
  let kind = txt p kKind
  let image = field p kImage
  require (elem kind imageFields) labelUnknownProfileImage
  require (validImage image && T.all validMime (T.drop (T.length imageMimePrefix) (txt image kType))) labelChooseAnImage
  let encoded = T.drop (T.length (imagePrefix image)) (txt image kData)
  let size = either (const emptyCount) BS.length (Base64.decode (utf8 encoded))
  require (size > emptyCount && size <= maxImageBytes) imageTooLarge
  w <- get
  let images = set kind (set kSize (toJSON size) image) (field (profile w) kImages)
  put w {profile = set kImages images (profile w)}
  where validMime c = isAscii c && (isAlphaNum c || elem c (T.unpack mimePunctuation))

jobFor :: JobId -> Sim Job
jobFor key = do
  e <- gets extras
  need labelJobNotFound (byId key (items e kJobs))

discardApplication :: JobId -> Sim ()
discardApplication key = updateExtras (changeList kApplicationDrafts (filter (\a -> txt a kJob /= key)))

submit :: Timestamp -> Payload -> Sim ActionResult
submit now p = do
  let key = txt p kJob
  job <- jobFor key
  require (not (flag job kClosed)) closedJob
  require (flag job kEasy) labelApplyOnCompanyWebsite
  require (not (flag job kFail)) submissionFailed
  w <- get
  let submitted a = txt a kJob == key && txt a kStatus == kSubmitted
  require (not (any submitted (items (extras w) kApplications))) alreadyApplied
  let provided k = not (T.null (T.strip (txt p k)))
  require (provided kFirstName && provided kLastName && (not (flag job kPhoneRequired) || provided kPhone) &&
           T.isInfixOf emailAt (txt p kEmail)) labelCompleteYourContactInformation
  require (not (T.null (txt (field p kResume) kName))) labelARSumIsRequired
  require (not (flag job kRequiresAnswer) || provided kAnswer) missingAnswer
  employer <- need labelCompanyNotFound (byId (txt job kCompany) (companies w))
  when (flag p kFollowCompany) (saveMember (set kFollowing (Bool True) employer))
  aid <- nextId prefixApp
  let at = String (iso now)
  let application = patch p [(kId,aid),(kRequisition,field job kRequisition),(kStatus,String kSubmitted),(kAt,at)]
  let notice = record [(kAt,at),(kText,String (T.append applicationSent (txt employer kName)))]
  updateExtras (changeList kApplications (\xs -> xs ++ [application]))
  discardApplication key
  updateExtras (changeList kNotifications (notice:))
  pure (record [(kId,aid)])

apply :: Actor -> Timestamp -> Action -> Sim ActionResult
apply actor now action = do
  let done operation = do
        operation
        pure (record [])
  case action of
    UpdateProfile p -> done (updateProfile p)
    UpdateImage p -> done (updateImage p)
    SaveJob key -> do
      _ <- jobFor key
      let toggle xs = if elem (String key) xs then filter (/= String key) xs else xs ++ [String key]
      done (updateExtras (changeList kSavedJobs toggle))
    ApplicationNote key body -> do
      e <- gets extras
      a <- need labelApplicationNotFound (byId key (items e kApplications))
      require (units body <= noteLimit) longNote
      let updated = set kNote (String body) a
      done (updateExtras (changeList kApplications (replaceById updated)))
    SaveApplication p -> do
      _ <- jobFor (txt p kJob)
      discardApplication (txt p kJob)
      let draft = set kAt (String (iso now)) p
      done (updateExtras (changeList kApplicationDrafts (\xs -> xs ++ [draft])))
    DiscardApplication key -> done (discardApplication key)
    Apply p -> submit now p
    SaveDraft p -> do
      let body = txt p kText
      let image = field p kImage
      require (field p kText == String body && units body <= postLimit) longPost
      require (image == Null || T.isPrefixOf imageMimePrefix (txt image kType)) labelChooseAnImage
      mentions <- validateMentions p
      let draft = record [(kText,String body),(kMentions,mentions),(kImage,image),(kSchedule,field p kSchedule)]
      done (setDraft actor draft)
    DiscardDraft -> done (setDraft actor Null)
    Publish -> publish actor now
    Invite target note -> done (invite actor now target note)
    AcceptInvite key -> done (respondInvitation actor (Accept key))
    Withdraw key -> done (respondInvitation actor (Cancel key))
    Follow key -> do
      orgs <- gets companies
      org <- need labelCompanyNotFound (byId key orgs)
      done (saveMember (toggleFollow org))
    React key kind -> do
      post <- findPost key now
      require (not (flag post kFail)) failedReaction
      done (savePost (setReaction actor now kind post))
    AddComment key p -> done (addComment actor now key p)
    CommentOption key cid op p -> done (commentOption actor now key cid op p)
    HidePost key -> do
      _ <- findPost key now
      let hide xs = xs ++ [String key | notElem (String key) xs]
      done (updateExtras (changeList kHiddenPosts hide))
    UnhidePost key -> done (updateExtras (changeList kHiddenPosts (filter (/= String key))))
    SendMessage target p -> done (sendMessage actor now target p)
    Repost key body -> do
      _ <- findPost key now
      e <- gets extras
      let match a = txt a kKind == kRepost && txt a kPost == key && T.null (txt a kText)
      let existing = T.null body && any match (items e kActivity)
      unless existing (addActivity kRepost key [(kText,String body),(kAt,String (iso now))])
      pure (record [(kAlreadyReposted,Bool existing)])


-- Participant views
mailbox :: Actor -> Timestamp -> World -> [Message]
mailbox actor now w =
  let owner = actorId actor
      visible m = elem owner [sender m,recipient m] && dated kAt now m
      project m =
        let peer = if sender m == owner then recipient m else sender m
        in patch m [(kSender,String (sender m)),(kPeer,String peer)]
  in map project (filter visible (messages w))

urlPart :: Text -> Text
urlPart value = decodeText (urlEncode False (utf8 value))

slugOf :: Member -> Slug
slugOf row =
  let keep c = if isAscii c && isAlphaNum c then c else ' '
      clean = T.map keep (T.toLower (normalize NFKD (txt row kName)))
      derived = T.intercalate hyphen (T.words clean ++ [identifier row])
  in fallback (txt row kSlug) derived

feedPath :: Actor -> World -> Route
feedPath actor w =
  let base = txt (profile w) kSlug
      members = people w ++ companies w
      slug = maybe base slugOf (byId (actorId actor) members)
      taken m = identifier m /= actorId actor && slugOf m == slug
      duplicate = actor /= Ali && (base == slug || any taken members)
      unique = if duplicate then T.concat [slug,tilde,actorId actor] else slug
  in T.concat [routeIn,urlPart unique,routeFeed]

only :: [Field] -> Document -> Document
only keys row = record [(key,field row key) | key <- keys,has row key]

appState :: Maybe Session -> Actor -> Timestamp -> World -> View
appState session actor now w =
  let (due,future) = partition (dated kSchedule now) (scheduled w)
      ordered = sortOn (\p -> Down (timestamp (field p kSchedule))) due ++ posts w
      clean p = without [kFail] p
      visible p = actor == Ali || (flag p kAvailable && dated kAt now p)
      shown = map (postView actor now (txt (profile w) kSlug)) (filter visible ordered)
      withPeers i = patch i [(kSender,String (sender i)),(kRecipient,String (recipient i))]
      invites = map withPeers (invitations w)
      outgoing = [set kPerson (String (recipient i)) i | i <- invites,sender i == actorId actor]
      incoming = [i | i <- invites,recipient i == actorId actor,txt i kStatus == kPending]
      context = case session of
        Nothing -> []
        Just s -> [(kSessionRole,String (roleName (role s))),(kSimulationId,toJSON (selected s)),
                   (kFeedPath,String (feedPath actor w)),(kTimelineEpoch,toJSON (timeEpoch (timeline w)))]
      common = context ++ [(kClock,String (iso now)),(kMessages,toJSON (mailbox actor now w)),
                (kInvitations,toJSON outgoing),(kReceivedInvitations,toJSON incoming)]
      internal = [kSeq,kGenesis,kPopulationVersion,kInboxInitialized,kNpcDrafts]
      jobs = items (extras w) kJobs
      user = patch (without internal (worldData w))
               [(kPosts,toJSON shown),(kScheduled,toJSON (map clean future)),(kJobs,toJSON (map clean jobs))]
      npc = npcView actor w shown future jobs
  in patch (if actor == Ali then user else npc) common

postView :: Actor -> Timestamp -> Slug -> Post -> Post
postView actor now slug original =
  let npc = actor /= Ali
      known row = if has row kMemberReactions && npc then changeList kMemberReactions (filter (dated kAt now)) row else row
      rename row = if npc && txt row kAuthor == actorId Ali then set kAuthor (String slug) row else row
      project (index,c) =
        let row = known c
            n = length (items row kMemberReactions)
            mine = myReaction actor row
            userLiked = field row kReaction /= Null || flag row kLiked
            total = num row kOtherReactions + n
            others = total - fromEnum (mine /= Null) + fromEnum userLiked
        in if npc then patch (rename (without [kLiked] row))
             [(kId,String (commentKey index c)),(kOtherReactions,toJSON others),(kReaction,mine)]
           else if n > emptyCount then set kOtherReactions (toJSON total) row else row
      visible (_,c) = not npc || (not (flag c kHidden) && dated kAt now c)
      cs = filter visible (zip [firstIndex..] (items original kComments))
      post = known (without [kFail] original)
      shown = if has post kComments || npc then set kComments (toJSON (map project cs)) post else post
      ali = record [(kAuthor,String slug),(kKind,field post kReaction)]
      allReactions = if field post kReaction == Null then shown else changeList kMemberReactions (\xs -> xs ++ [ali]) shown
  in if npc then set kReaction (myReaction actor post) (rename allReactions) else shown

npcView :: Actor -> World -> [Post] -> [Post] -> [Job] -> View
npcView actor w shown future jobs =
  let key = actorId actor
      member = fromMaybe Null (memberFor key w)
      ali = profile w
      slug = field ali kSlug
      me = patch (only userSummary ali) [(kId,slug),(kSlug,slug),(kRole,field ali kHeadline)]
      first keys = fromMaybe T.empty (find (\x -> not (T.null x)) (map (txt member) keys))
      headline = first [kRole,kTagline,kIndustry]
      publicMember = without [kConnection,kDegree,kFollowing,kBlocked] member
      npc = patch publicMember
        [(kSlug,String (fallback (txt member kSlug) key)),(kHeadline,String headline),
         (kFirstName,field member kName),(kLastName,String T.empty),
         (kCity,String (first [kCity,kLocation])),(kCountry,String (txt member kCountry)),
         (kEducation,String (txt member kEducation)),(kServices,Array V.empty),
         (kSkills,toJSON (items member kSkills)),(kExperience,toJSON (items member kExperience)),
         (kInterests,toJSON (items member kInterests))]
      who = record [(kId,String key),(kKind,String (actorKind actor)),(kName,field member kName)]
      candidate = record [(kConnection,String (fallback (txt member kConnection) kNone)),
                         (kId,String (actorId Ali)),(kName,field ali kName),(kSlug,slug)]
      others = map (without [kConnection,kDegree,kFollowing,kBlocked]) (people w)
      orgs = map (without [kFollowing,kConnection]) (companies w)
      upcoming = [without [kFail] p | p <- future, txt p kAuthor == key]
      openings = [only openingFields j | j <- jobs,not (flag j kClosed)]
      sorted = sortOn (\p -> Down (timestamp (field p kAt))) shown
      result = record [(kActor,who),(kProfile,npc),(kPeople,toJSON (others ++ [me])),
         (kCompanies,toJSON orgs),(kMessagingUser,candidate),(kPosts,toJSON sorted),
         (kNoteLength,field (field (extras w) kLimits) kNoteLength),
         (kDraft,field (field (extras w) kNpcDrafts) key),(kScheduled,toJSON upcoming),
         (kCompanyOpenings,toJSON openings)]
  in patch result [(k,Array V.empty) | k <- privateLists]


reject :: Status -> FailureReason -> IO a
reject status reason = throwIO (Failure status reason)

-- Storage
save :: DataFile -> Document -> IO ()
save file row = do
  let temporary = file ++ T.unpack tmpSuffix
  BL.writeFile temporary (encode row)
  renameFile temporary file

readDocument :: DataFile -> IO Document
readDocument file = do
  bytes <- BS.readFile file
  maybe (reject status500 invalidWorld) pure (decodeStrict' bytes)

readOptional :: DataFile -> IO (Maybe Document)
readOptional file = do
  exists <- doesFileExist file
  if exists then do
    value <- readDocument file
    pure (Just value)
  else pure Nothing

migrate :: DataFile -> DataFile -> IO ()
migrate old new = do
  exists <- doesFileExist old
  when exists (do
    conflict <- doesFileExist new
    when conflict (reject status500 conflictingFiles)
    renameFile old new)

worldFile :: DataDirectory -> Simulation -> DataFile
worldFile dir sim = joinPath [dir,T.unpack worldFolder,T.unpack (T.concat [worldPrefix,pack (simNumber sim),jsonSuffix])]

readWorld :: Server -> Simulation -> IO World
readWorld server sim = do
  row <- readDocument (worldFile (directory server) sim)
  pure (worldFrom row)

saveWorld :: Server -> Simulation -> World -> IO ()
saveWorld server sim world = save (worldFile (directory server) sim) (worldValue world)

saveIndex :: Server -> [Simulation] -> IO ()
saveIndex server simulations = do
  let version sim =
        let status = case simStatus sim of
              Running -> [(kOpen,Bool True)]
              Paused t -> [(kOpen,Bool False),(kPausedAt,toJSON t)]
        in record (status ++ [(kId,String (simId sim)),(kName,String (simName sim)),
            (kNumber,toJSON (simNumber sim)),(kCreated,String (created sim)),(kPausedMs,toJSON (pausedDuration sim))])
  let index = record [(kVersions,toJSON (map version simulations))]
  save (combine (directory server) (T.unpack indexFile)) index
  writeIORef (registry server) simulations

initial :: Timestamp -> Simulation
initial now = Simulation defaultId initialName firstSimulation Running noPause (iso now)

loadIndex :: Server -> Timestamp -> IO [Simulation]
loadIndex server now = do
  index <- readOptional (combine (directory server) (T.unpack indexFile))
  case index of
    Nothing -> do
      let sims = [initial now]
      saveIndex server sims
      pure sims
    Just value -> do
      let rows = items value kVersions
      let active = txt value kActive
      let start = maximum (firstSimulation : map (\r -> num r kNumber) rows)
      let needsNumber r = identifier r /= defaultId && not (has r kNumber)
      let numbered = zip (map identifier (filter needsNumber rows)) [start+stepSize..]
      let version row = do
            let key = identifier row
            let n = fromMaybe (fromMaybe firstSimulation (lookup key numbered)) (asInt (field row kNumber))
            let live = if T.null active then flag row kOpen else key == active
            let paused = fromMaybe now (asInt (field row kPausedAt))
            let sim = Simulation key (txt row kName) n (if live then Running else Paused paused)
                                 (num row kPausedMs) (txt row kCreated)
            let old = joinPath [directory server,T.unpack worldFolder,T.unpack (T.append key jsonSuffix)]
            when (needsNumber row) (migrate old (worldFile (directory server) sim))
            pure sim
      sims <- mapM version rows
      let needsMigration = has value kActive || any (\row -> not (has row kNumber)) rows
      when needsMigration (saveIndex server sims)
      pure sims

initializeInbox :: World -> Timestamp -> World -> World
initializeInbox seed now w
  | flag (extras w) kInboxInitialized = w
  | otherwise =
    let welcome = fromMaybe Null (byId welcomeId (messages seed))
        datedWelcome = set kAt (String (iso now)) welcome
        fix m = if identifier m == welcomeId && field m kAt == Null then datedWelcome else m
        existing = map fix (messages w)
        received m = recipient m == actorId Ali && dated kAt now m
        add = not (any received existing) && welcome /= Null
    in w {messages = existing ++ [datedWelcome | add],extras = set kInboxInitialized (Bool True) (extras w)}

upgrade :: World -> World -> World
upgrade seed w =
  let version = num (extras w) kSocialFixturesVersion
      early = version < sharedVersion
      fixPost p
        | early && identifier p == sharedPost && not (has p kLayout) = set kLayout (String kShared) p
        | early && identifier p == companyPost && not (has p kAuthorType) && txt p kAuthor /= actorId Ali =
            set kAuthorType (String kCompany) p
        | otherwise = p
      fixContact m
        | early && identifier m == contactId && txt m kConnection == kNone &&
          not (any (\i -> txt i kPerson == contactId) (invitations w)) = set kConnection (String kConnected) m
        | otherwise = m
      current = map fixPost (posts w)
      missing p = T.isPrefixOf fieldPrefix (identifier p) && notElem (identifier p) (map identifier current)
      added = if version < fixtureVersion then filter missing (posts seed) else []
      combined = take insertAt current ++ take featuredCount added ++ drop insertAt current ++ drop featuredCount added
      search = kSearchVerticals
      e = if has (extras w) search then extras w else set search (field (extras seed) search) (extras w)
  in w {posts = combined,people = map fixContact (people w),extras = set kSocialFixturesVersion (toJSON (max version fixtureVersion)) e}

importLegacy :: World -> Document -> World
importLegacy seed old =
  let defaults = worldData seed
      combine key =
        let current = items old key
            merge row = patch (fromMaybe Null (byId (identifier row) (items defaults key))) (entries row)
            missing row = not (isJust (byId (identifier row) current))
        in (key,toJSON (map merge current ++ filter missing (items defaults key)))
      clean = without [kEvents,kApprovals,kConfirmations,kViolations,kDraftRevision] old
      additions = [(key,field defaults key) | key <- [kApplicationDrafts,kFeedRecommendations],not (has old key)]
      base = worldFrom (patch clean (additions ++ map combine [kPeople,kCompanies,kJobs,kPosts]))
      strip = without [kDraftSignature,kConfirmationId]
      planned p = set kAt (field p kSchedule) (strip p)
  in base {posts = map strip (posts base),scheduled = map planned (scheduled base)}

initialize :: Server -> IO ()
initialize server = do
  now <- readClock (clockPath server)
  let root = directory server
  let file = worldFile root (initial now)
  migrate (combine root (T.unpack legacyState)) file
  exists <- doesFileExist file
  unless exists (do
    legacy <- readOptional (combine root (T.unpack legacyRun))
    let base = case legacy of
          Just row | has row kWorld -> importLegacy (starter server) (field row kWorld)
          _ -> starter server
    save file (worldValue base))
  sims <- if mode server == Portal then loadIndex server now else pure [initial now]
  forM_ sims (\sim -> do
    before <- readWorld server sim
    let world = if simId sim == defaultId then upgrade (starter server) before else before
    let updated = initializeInbox (starter server) (simulationTime sim now world) world
    when (worldValue before /= worldValue updated) (saveWorld server sim updated))
  writeIORef (registry server) sims

lookupSim :: Server -> SimulationId -> IO (Maybe Simulation)
lookupSim server key = do
  sims <- readIORef (registry server)
  pure (find (\s -> simId s == key) sims)

getSimulation :: Server -> SimulationId -> IO Simulation
getSimulation server key = do
  found <- lookupSim server key
  maybe (reject status404 unknownSimulation) pure found


-- HTTP boundary
type Uploads = [(Field,Form.FileInfo BL.ByteString)]
data Input = Input
  { request :: Request
  , route :: Route
  , fields :: FormFields
  , uploads :: Uploads
  , bodyBytes :: FileBytes
  , clock :: Timestamp
  }

headerName :: HeaderLabel -> HeaderName
headerName name = CI.mk (utf8 name)

header :: Request -> HeaderName -> HeaderValue
header req name = decodeText (fromMaybe BS.empty (lookup name (requestHeaders req)))

param :: FormFields -> Field -> FieldValue
param pairs name = fromMaybe T.empty (lookup name pairs)

query :: Input -> Field -> FieldValue
query input key = param (map decodePair (queryString (request input))) key
  where decodePair (k,v) = (decodeText k,maybe T.empty decodeText v)

isGet :: Input -> Bool
isGet input = requestMethod (request input) == methodGet

isPost :: Input -> Bool
isPost input = requestMethod (request input) == methodPost

check :: Bool -> Status -> FailureReason -> IO ()
check ok status reason = unless ok (reject status reason)

readBody :: Request -> Count -> IO FileBytes
readBody req limit = loop emptyCount []
  where
    loop n chunks = do
      bytes <- getRequestBodyChunk req
      let size = n + BS.length bytes
      check (size <= limit) status413 formTooLarge
      if BS.null bytes then pure (BS.concat (reverse chunks)) else loop size (bytes:chunks)

validOrigin :: Request -> Bool
validOrigin req = case parseURI (T.unpack (header req (headerName headerOrigin))) of
  Nothing -> False
  Just uri -> case uriAuthority uri of
    Nothing -> False
    Just authority ->
      let host = T.pack (uriRegName authority ++ uriPort authority)
      in elem (T.pack (uriScheme uri)) [kHttp,kHttps] && host == header req hHost

readInput :: Server -> Request -> Timestamp -> IO Input
readInput server req time = do
  let path = decodeText (rawPathInfo req)
  let post = requestMethod req == methodPost
  let action = path == routeApiAction
  let edit = T.isPrefixOf profileSubpath path
  let legacy = elem path [routeLogin,routeLoginSlash]
  when (mode server == Portal && post && not legacy)
    (check (validOrigin req) status403 invalidOrigin)
  let limit = if action || edit then maxBodyBytes else maxFormBytes
  bytes <- if post && not legacy then readBody req limit else pure BS.empty
  let empty = Input req path [] [] bytes time
  if not post || action || legacy || path == routeLogout then pure empty else do
    kind <- maybe (reject status415 missingForm) pure (Form.getRequestBodyType req)
    buffer <- newIORef bytes
    let pop = atomicModifyIORef' buffer (\b -> (BS.empty,b))
    (params,files) <- Form.sinkRequestBody Form.lbsBackEnd kind pop
    let decoded = [(decodeText k,decodeText v) | (k,v) <- params]
    pure empty {fields = decoded,uploads = [(decodeText k,v) | (k,v) <- files]}

json :: Status -> Document -> Response
json status value = responseLBS status [(hContentType,utf8 jsonMime)] (encode value)

errorResponse :: Failure -> Response
errorResponse (Failure status reason) = json status (record [(kError,String reason)])

redirect :: Route -> Response
redirect path = responseLBS status303 [(hLocation,utf8 path)] BL.empty

withHeader :: HeaderName -> HeaderValue -> Response -> Response
withHeader name value = mapResponseHeaders ((name,utf8 value):)

html :: Status -> Html -> Response
html status body = responseLBS status [(hContentType,utf8 htmlMime)] (BL.fromStrict (utf8 body))

-- Interpolate only escaped text or trusted HTML fragments.
render :: Html -> [Html] -> Html
render template values =
  let chunks = T.splitOn placeholder template
  in T.concat (zipWith T.append chunks (values ++ [T.empty]))

escape :: Text -> Html
escape = T.concatMap encodeChar
  where
    encodeChar '&' = htmlAmp
    encodeChar '<' = htmlLess
    encodeChar '>' = htmlGreater
    encodeChar '"' = htmlQuote
    encodeChar '\'' = htmlApostrophe
    encodeChar c = T.singleton c

hidden :: Field -> FieldValue -> Html
hidden name value = render hiddenInput [name,escape value]

form :: Route -> Html -> Label -> Html
form path content label = render postForm [path,content,label]

page :: Maybe Role -> Label -> Html -> Response
page signed title body = pageWith status200 (signed == Just Admin) signed title body

pageWith :: Status -> Bool -> Maybe Role -> Label -> Html -> Response
pageWith status adminTheme signed title body =
  let theme = if adminTheme then adminClass else T.empty
      nav = case signed of
        Nothing -> T.empty
        Just r -> render navigation [roleName r,form routeLogout T.empty labelSignOut]
  in html status (render portalPage [theme,escape title,nav,escape title,body])

userLogin :: SimulationId -> Bool -> Status -> FailureReason -> Response
userLogin key forget status reason =
  let attr = if forget then cmdDataForget else T.empty
  in html status (render userPage [attr,hidden kSimulation key,escape reason])

loginPage :: Maybe Simulation -> Status -> FailureReason -> Response
loginPage sim status reason =
  let title = maybe labelAdministratorAccess simName sim
      context = hidden kSimulation (maybe T.empty simId sim)
      script = if isJust sim then appScript else T.empty
      problem = if T.null reason then T.empty else render loginErrorPanel [escape reason]
      panel = render loginPanel [escape title,context,script]
  in pageWith status (not (isJust sim)) Nothing labelSignIn (T.append problem panel)

simulationList :: Server -> IO Response
simulationList server = do
  sims <- readIORef (registry server)
  let card sim = render simLink
                   [urlPart (simId sim),escape (simName sim)]
  let cards = T.concat [card s | s <- sims,simStatus s == Running]
  let body = render simList
               [fallback cards emptySimList]
  pure (page Nothing labelActiveSimulations body)

-- Authentication
randomToken :: IO Token
randomToken = do
  bytes <- getEntropy tokenBytes
  pure (decodeText (Hex.encode bytes))

sessionToken :: Input -> Token
sessionToken input =
  let cookies = parseCookies (utf8 (header (request input) hCookie))
  in decodeText (fromMaybe BS.empty (lookup (utf8 cookieName) cookies))

cookie :: Server -> Token -> Duration -> Response -> Response
cookie server token seconds =
  let suffix = if secure server then secureAttribute else T.empty
      value = T.concat [cookieName,equals,token,cookieOptions,pack seconds,suffix]
  in withHeader (headerName headerSetCookie) value

storeSession :: Server -> Token -> Session -> IO ()
storeSession server token session = modifyIORef' (sessions server) (Map.insert token session)

getSession :: Server -> Input -> IO (Maybe Session)
getSession server input = do
  now <- realTime
  modifyIORef' (sessions server) (Map.filter (\s -> expires s > now))
  active <- readIORef (sessions server)
  pure (Map.lookup (sessionToken input) active)

authenticate :: Server -> Input -> Maybe Role -> IO ()
authenticate server input wanted = do
  now <- realTime
  let req = request input
  let forwarded = T.strip (snd (T.breakOnEnd comma (header req (headerName headerXForwardedFor))))
  let address = case remoteHost req of
        Socket.SockAddrInet _ ip -> pack ip
        Socket.SockAddrInet6 _ _ ip _ -> pack ip
        addr -> pack addr
  let ip = if secure server then fallback forwarded address else address
  modifyIORef' (attempts server) (Map.filter (\(Attempt _ end) -> end > now))
  previous <- readIORef (attempts server)
  let Attempt count end = Map.findWithDefault (Attempt emptyCount (now+attemptWindow)) ip previous
  check (count < attemptLimit) status429 rateLimited
  let actual = SHA.hash (utf8 (param (fields input) kPassword))
  let passwordFor r = Map.lookup r (passwords server)
  let expected = fromMaybe (BS.replicate tokenBytes (fromIntegral zeroByte)) (passwordFor =<< wanted)
  unless (BA.constEq expected actual && isJust wanted) (do
    modifyIORef' (attempts server) (Map.insert ip (Attempt (count+stepSize) end))
    reject status401 invalidLogin)

canonicalFeed :: Server -> Session -> IO Route
canonicalFeed server session = case selected session of
  Nothing -> pure routeAdmin
  Just key -> do
    sim <- getSimulation server key
    world <- readWorld server sim
    pure (feedPath (fromMaybe Ali (identity session)) world)

login :: Server -> Input -> IO Response
login server input = do
  let dedicated = route input == routeUserLogin
  let wantsJson = dedicated && header (request input) hAccept == jsonMime
  let key = param (fields input) kSimulation
  let username = param (fields input) kUsername
  sims <- readIORef (registry server)
  let active = filter (\sim -> simStatus sim == Running) sims
  let sim = if dedicated && T.null key then listToMaybe active else find (\s -> simId s == key) active
  let permitted r = (not dedicated || r == User) && (isJust sim || r == Admin)
  let wanted = find (\r -> roleName r == username && permitted r) [Admin,User,Simulant]
  let failure (Failure status reason)
        | wantsJson = pure (errorResponse (Failure status reason))
        | dedicated = pure (userLogin key False status reason)
        | otherwise = pure (loginPage sim status reason)
  let signIn = do
        check (not dedicated || isJust sim) status409 noActiveSimulation
        authenticate server input wanted
        r <- maybe (reject status401 invalidLogin) pure wanted
        token <- randomToken
        now <- realTime
        let session = Session r (fmap simId sim) Nothing (now + sessionSeconds * millis) Nothing Nothing
        location <- case r of
          User -> canonicalFeed server session
          Admin -> pure routeAdmin
          Simulant -> pure routeSimulantNpcs
        modifyIORef' (sessions server) (Map.delete (sessionToken input))
        storeSession server token session
        let info = record [(kLocation,String location),(kSimulation,toJSON (selected session))]
        pure (cookie server token sessionSeconds (if wantsJson then json status200 info else redirect location))
  if not dedicated && not (T.null key) && not (isJust sim) then simulationList server else catch signIn failure

logout :: Server -> Input -> Session -> IO Response
logout server input session = do
  modifyIORef' (sessions server) (Map.delete (sessionToken input))
  if role session == User
    then pure (cookie server signedOutMarker sessionSeconds (redirect routeUserLogin))
    else pure (cookie server T.empty expiredCookie (redirect routeSimulations))


-- Process startup
environment :: EnvironmentKey -> IO EnvironmentValue
environment name = do
  value <- lookupEnv (T.unpack name)
  pure (maybe T.empty T.pack value)

loadPasswords :: Mode -> IO (Map.Map Role PasswordHash)
loadPasswords Standalone = pure Map.empty
loadPasswords Portal = do
  let load r = do
        secret <- environment (T.concat [passwordPrefix,T.toUpper (roleName r),passwordSuffix])
        check (units secret >= passwordMinimum) status500 (T.append passwordTooShort (roleName r))
        pure (r,SHA.hash (utf8 secret))
  pairs <- mapM load [Admin,User,Simulant]
  pure (Map.fromList pairs)

dataDirectory :: EnvironmentValue -> IO DataDirectory
dataDirectory volume = do
  dir <- environment envSimkedinDataDir
  home <- getHomeDirectory
  xdg <- environment envXdgStateHome
  let stateRoot = if T.null xdg then combine home (T.unpack linuxFolder) else T.unpack xdg
  let local = if T.pack os == kDarwin then combine home (T.unpack macFolder) else combine stateRoot (T.unpack appFolder)
  pure (T.unpack (fallback dir (fallback volume (T.pack local))))

start :: IO Server
start = do
  railway <- environment envRailwayEnvironmentId
  volume <- environment envRailwayVolumeMountPath
  portal <- environment envSimkedinPortal
  environmentName <- environment envNodeEnv
  let hosted = not (T.null railway)
  let deployment = if hosted || portal == enabled then Portal else Standalone
  check (not hosted || not (T.null volume)) status500 missingVolume
  hashes <- loadPasswords deployment
  dir <- dataDirectory volume
  clockOverride <- environment envSimkedinClockFile
  createDirectoryIfMissing True (combine dir (T.unpack worldFolder))
  let file = combine dir (T.unpack starterName)
  stored <- readOptional file
  seed <- case stored of
    Just row -> pure row
    Nothing -> do
      row <- readDocument (combine (T.unpack bundlePath) (T.unpack starterName))
      save file row
      pure row
  files <- readDocument (T.unpack assetFile)
  logins <- newIORef Map.empty
  counts <- newIORef Map.empty
  sims <- newIORef []
  lock <- newMVar ()
  let path = T.unpack (fallback clockOverride clockFile)
  let server = Server dir path deployment (hosted || environmentName == kProduction) hashes logins counts sims (worldFrom seed) files lock
  initialize server
  pure server

main :: IO ()
main = Socket.withSocketsDo (do
  server <- start
  port <- environment envPort
  railway <- environment envRailwayEnvironmentId
  let number = fromMaybe defaultPort (readMaybe (T.unpack port))
  let host = if T.null railway then loopbackHost else publicHost
  sock <- Socket.socket Socket.AF_INET Socket.Stream Socket.defaultProtocol
  Socket.setSocketOption sock Socket.ReuseAddr reuseAddress
  let hints = Socket.defaultHints {Socket.addrFamily = Socket.AF_INET,Socket.addrSocketType = Socket.Stream}
  addresses <- Socket.getAddrInfo (Just hints) (Just (T.unpack host)) (Just (show (number :: Port)))
  address <- maybe (reject status500 invalidAddress) pure (listToMaybe addresses)
  Socket.bind sock (Socket.addrAddress address)
  Socket.listen sock Socket.maxListenQueue
  actual <- Socket.socketPort sock
  TextIO.putStrLn (T.concat [startupBanner,pack actual,routeFeed])
  hFlush stdout
  let compress mime = elem mime (map utf8 [jsonMime,scriptMime,cssMime])
  let settings = defaultGzipSettings {gzipCheckMime = compress}
  Warp.runSettingsSocket Warp.defaultSettings sock (gzip settings (application server)))


-- Admin
data AdminAction = Create | Clone | Rename | Activate | Pause | Open deriving Eq

adminCommands :: [(Route,AdminAction)]
adminCommands = [(routeAdminCreate,Create),(routeAdminClone,Clone),(routeAdminRename,Rename),
                 (routeAdminActivate,Activate),(routeAdminPause,Pause),(routeAdminOpen,Open)]

statusLabel :: Simulation -> Label
statusLabel sim = if simStatus sim == Running then labelActive else labelPaused

adminPage :: Server -> IO Response
adminPage server = do
  sims <- readIORef (registry server)
  let version sim =
        let key = hidden kId (simId sim)
            live = simStatus sim == Running
            toggle = if live then form routeAdminPause key labelPause else form routeAdminActivate key labelActivate
            rename = render renameInput
                            [pack nameLimit,escape (simName sim)]
            clone = render copyInput [pack nameLimit]
        in render versionPanel [escape (simName sim),T.toLower (statusLabel sim),statusLabel sim,pack (simNumber sim),
            escape (T.take dateWidth (created sim)),urlPart (simId sim),form routeAdminOpen key labelOpenFeed,toggle,
            form routeAdminRename (T.append key rename) labelRename,form routeAdminClone (T.append key clone) labelCloneCurrentData]
  pure (page (Just Admin) labelSimulations (render adminPanel [pack nameLimit,T.concat (map version sims)]))

manage :: Server -> Session -> Input -> AdminAction -> IO Response
manage server session input action = do
  sims <- readIORef (registry server)
  let key = param (fields input) kId
  let name = T.strip (param (fields input) kName)
  let now = clock input
  when (elem action [Create,Clone,Rename])
    (check (not (T.null name) && units name <= nameLimit) status400 invalidSimName)
  let create world paused = do
        newKey <- randomToken
        time <- realTime
        let number = maximum (emptyCount : map simNumber sims) + stepSize
        let new = Simulation newKey name number (Paused now) paused (iso time)
        saveWorld server new world
        saveIndex server (sims ++ [new])
        pure (redirect routeAdmin)
  let update sim = do
        let replace old = if simId old == key then sim else old
        saveIndex server (map replace sims)
        pure (redirect routeAdmin)
  case action of
    Create -> create (initializeInbox (starter server) now (starter server)) noPause
    Clone -> do
      source <- getSimulation server key
      world <- readWorld server source
      let stopped = case simStatus source of
            Running -> noPause
            Paused at -> now - at
      create world (pausedDuration source + stopped)
    Open -> do
      _ <- getSimulation server key
      let active = session {selected = Just key}
      storeSession server (sessionToken input) active
      redirectFeed server active
    Rename -> do
      sim <- getSimulation server key
      update sim {simName = name}
    Activate -> do
      sim <- getSimulation server key
      let elapsed = case simStatus sim of
            Running -> noPause
            Paused at -> max noPause (now-at)
      update sim {simStatus = Running,pausedDuration = pausedDuration sim + elapsed}
    Pause -> do
      sim <- getSimulation server key
      let status = if simStatus sim == Running then Paused now else simStatus sim
      update sim {simStatus = status}

counts :: World -> [(Field,Count)]
counts w =
  let allPosts = posts w ++ scheduled w
      comments = concatMap (\p -> items p kComments) allPosts
      reactions row = length (items row kMemberReactions) + fromEnum (flag row kLiked || field row kReaction /= Null)
  in [(kPosts,length allPosts),(kComments,length comments),(kJobs,length (items (extras w) kJobs)),
      (kReactions,sum (map reactions (allPosts ++ comments))),(kApplications,length (items (extras w) kApplications)),
      (kInvitations,length (invitations w)),(kMessages,length (messages w))]

timeMachine :: Server -> Session -> Input -> IO Response
timeMachine server session input = do
  let key = if isGet input then query input kId else param (fields input) kId
  sim <- getSimulation server key
  w <- readWorld server sim
  now <- currentTime server sim w
  let path = route input
  let revision = timeRevision (timeline w)
  let prefix = [escape (simName sim),statusLabel sim]
  let back = T.append timeQuery (urlPart key)
  let context = hidden kId key
  let showPage title template values = pure (page (Just Admin) title (render template (prefix ++ values)))
  if isGet input && path == routeAdminTime then do
    let control = render dateInput [dubai now]
    showPage labelTimeMachine timePanel [form routeAdminTimePreview (T.append context control) labelPreviewJump]
  else if isPost input && path == routeAdminTimePreview then do
    target <- maybe (reject status400 invalidLocalTime) pure (parseDubai (param (fields input) kTarget))
    let direction = if target < now then Rewind else Forward
    let rewind = direction == Rewind
    let (after,reverted) = jump now target w
    let removed = T.concat [render countItem [k,pack (a-b)] | ((k,a),(_,b)) <- zip (counts w) (counts after), a>b]
    let summary = if T.null removed then noChanges else render countList [removed]
    let detail = if rewind then render rewindNotice [pack reverted,summary]
                 else advanceNotice
    token <- randomToken
    storeSession server (sessionToken input) session {pendingJump = Just (JumpPlan key target direction revision token)}
    let label = if rewind then labelConfirmRewind else labelConfirmJump
    let button = form routeAdminTimeApply (T.append context (hidden kToken token)) label
    showPage labelConfirmTimeJump jumpPanel [dubai now,dubai target,detail,button,back]
  else do
    check (isPost input) status405 useTimeForm
    let stale = staleJump
    case pendingJump session of
      Just (JumpPlan sid target direction rev token) -> do
        check (path == routeAdminTimeApply && sid == key && token == param (fields input) kToken &&
               revision == rev && (direction == Rewind) == (target < now)) status409 stale
        let (after,_) = jump now target w
        saveWorld server sim after
        storeSession server (sessionToken input) session {pendingJump = Nothing}
        pure (redirect back)
      Nothing -> reject status409 stale

adminRoute :: Server -> Session -> Input -> IO Response
adminRoute server session input = do
  check (role session == Admin) status403 adminRequired
  let path = route input
  if isGet input && path == routeAdmin then adminPage server
  else if elem path [routeAdminTime,routeAdminTimePreview,routeAdminTimeApply] then timeMachine server session input
  else case lookup path adminCommands of
    Just command | isPost input -> manage server session input command
    _ -> reject status404 unknownAdminPage

-- Simulant identities and profiles
npcList :: Simulation -> World -> Response
npcList sim w =
  let card company m =
        let org = maybe T.empty (\c -> txt c kName) (byId (txt m kCompany) (companies w))
            parts = filter (\x -> not (T.null x)) [txt m kRole,org]
            detail = if company then txt m kIndustry else T.intercalate detailSeparator parts
        in render npcCard [escape (identifier m),escape (txt m kName),escape detail]
      section kind title rows =
        let sorted = sortOn (\m -> T.toLower (txt m kName)) rows
            context = T.append (hidden kSimulation (simId sim)) (hidden kKind kind)
            cards = map (card (kind == kCompany)) sorted
        in render npcSection [kind,title,title,pack (length rows),context,T.concat cards]
      intro = render npcIntro [escape (simName sim)]
      body = T.concat [intro,section kPerson labelPeople (people w),section kCompany labelCompanies (companies w)]
  in page (Just Simulant) labelChooseAnNPC body

data FieldType = Short | Long | Lines | Flag | Employer | Positions | Whole | Website | Photo
  deriving Eq
type FieldSpec = (Field,Label,FieldType)

profileSpec :: Actor -> [FieldSpec]
profileSpec (Company _) =
  [(kName,labelCompanyName,Short),(kTagline,labelTagline,Short),(kIndustry,labelIndustry,Short),
   (kSector,labelSectorCode,Whole),(kLocation,labelLocation,Short),(kAbout,labelAbout,Long),
   (kWebsite,labelWebsite,Website),(kSize,labelCompanySize,Short),(kFollowers,labelFollowerCount,Whole),
   (kSpecialties,labelSpecialties,Lines),(kSlug,labelCompanyURLSlug,Short)]
profileSpec _ =
  [(kName,labelName,Short),(kRole,labelHeadlineRole,Short),(kCompany,labelEmployer,Employer),
   (kCurrent,labelCurrentRole,Flag),(kCity,labelCity,Short),(kCountry,labelCountry,Short),
   (kAbout,labelAbout,Long),(kEducation,labelEducation,Long),(kSkills,labelSkills,Lines),
   (kInterests,labelInterests,Lines),(kExperience,labelExperience,Positions),
   (kCanInvite,labelAcceptsInvitations,Flag),(kSlug,labelProfileURLSlug,Short)]

imageSpec :: Actor -> [FieldSpec]
imageSpec actor = [(kAvatar,if actorKind actor == kCompany then labelCompanyLogo else labelProfilePhoto,Photo),
                   (kCover,labelCoverImage,Photo)]

jobSpec :: [FieldSpec]
jobSpec = [(kTitle,labelJobTitle,Short),(kCompany,labelCompany,Short),(kStartYear,labelStartYear,Whole),(kDescription,labelDescription,Long)]

editor :: Actor -> World -> Profile -> Html
editor actor w values =
  let input key value typ attrs = render profileInput [key,typ,escape value,attrs]
      area key value = render profileArea [key,escape value]
      label name control = render profileLabel [name,control]
      select key value options =
        let option (v,l) = render profileOption [escape v,if v==value then selectedOption else T.empty,escape l]
        in render profileSelect [key,T.concat (map option options)]
      position job =
        let column (key,title,kind) =
              let name = T.append prefixJob key
                  value = txt job key
                  control = if kind == Long then area name value else input name value (if kind==Whole then kNumber else kText) T.empty
              in label title control
        in render positionPanel [T.concat (map column jobSpec)]
      image key title =
        let photo = field (field values kImages) key
            remove = if photo == Null then T.empty else render removePhoto [escape (txt photo kName),key]
        in render imagePanel [title,remove,title,key]
      control (key,title,kind) =
        let value = txt values key
            wrap = label title
        in case kind of
          Positions -> render jobPanel [T.concat (map position (items values key)),position Null]
          Photo -> image key title
          Short -> wrap (input key value kText (if key == kName then kRequired else T.empty))
          Whole -> wrap (input key value kNumber numericAttrs)
          Website -> wrap (input key value kUrl T.empty)
          Long -> wrap (area key value)
          Lines -> label (T.append title linesHint) (area key (T.intercalate newline (map asText (items values key))))
          Flag -> wrap (select key value [(T.empty,labelUnspecified),(kTrue,labelYes),(kFalse,labelNo)])
          Employer -> wrap (select key value ((T.empty,labelNoEmployer) : [(identifier c,txt c kName) | c <- companies w]))
  in T.concat (map control (profileSpec actor ++ imageSpec actor))


proposed :: Input -> Actor -> World -> Profile -> IO Profile
proposed input actor w base = do
  let params = fields input
  let number title value = do
        let invalid = T.append wholeNumberRequired title
        let parsed = readMaybe (T.unpack value) :: Maybe Integer
        n <- maybe (reject status400 invalid) pure parsed
        check (T.all isDigit value && n <= toInteger maxSafeInteger) status400 invalid
        pure (toJSON n)
  let positions = do
        let column (key,_,_) = [(key,T.strip value) | (k,value) <- params,k==T.append prefixJob key]
        let cell (key,value) = if key /= kStartYear then pure (key,String value) else do
              check (T.length value == yearDigits && T.all isDigit value) status400 invalidYear
              n <- number key value
              pure (key,n)
        let position cells = do
              pairs <- mapM cell [(key,value) | (key,value) <- cells,not (T.null value)]
              pure (record pairs)
        rows <- mapM position (transpose (map column jobSpec))
        pure (toJSON (filter (/= record []) rows))
  let parse row (key,title,kind) = do
        let value = T.strip (param params key)
        let empty = T.null value
        when (key == kName) (check (not empty) status400 missingName)
        when (key == kSlug && not empty) (do
          let valid part = not (T.null part) && T.all (\c -> isAscii c && isAlphaNum c) part
          check (all valid (T.splitOn hyphen value) && T.toLower value /= actorId Ali) status400
            invalidSlug)
        parsed <- case kind of
          Positions -> positions
          Lines -> pure (toJSON (filter (\x -> not (T.null x)) (map T.strip (T.lines value))))
          Whole | not empty -> number title value
          Flag | not empty -> do
            check (elem value [kTrue,kFalse]) status400 (T.append invalidField title)
            pure (Bool (value == kTrue))
          Employer -> do
            check (empty || isJust (byId value (companies w))) status400 invalidEmployer
            pure (if empty then Null else String value)
          Website | not empty -> do
            let valid uri = elem (T.pack (uriScheme uri)) [kHttp,kHttps] && isJust (uriAuthority uri)
            check (maybe False valid (parseURI (T.unpack value))) status400 invalidWebsite
            pure (String value)
          _ -> pure (String value)
        let blank = elem parsed [String T.empty,Array V.empty,Null]
        if blank && field row key == Null then pure row
        else if blank && elem kind [Flag,Whole] then pure (without [key] row)
        else pure (set key parsed row)
  let photo images key = do
        let remove = isJust (lookup (T.append prefixRemove key) params)
        let current = if remove then without [key] images else images
        case lookup key (uploads input) of
          Just file | not (BL.null (Form.fileContent file)) -> do
            let bytes = BL.toStrict (Form.fileContent file)
            let mime = decodeText (Form.fileContentType file)
            check (BS.length bytes <= maxImageBytes && elem mime imageTypes) status400 invalidPhoto
            let encoded = T.concat [dataPrefix,mime,base64Delimiter,decodeText (Base64.encode bytes)]
            let image = record [(kName,String (decodeText (Form.fileName file))),(kType,String mime),
                                (kSize,toJSON (BS.length bytes)),(kData,String encoded)]
            pure (set key image current)
          _ -> pure current
  updated <- foldM parse base (profileSpec actor)
  images <- foldM photo (field base kImages) imageFields
  pure (set kImages images updated)

confirmPage :: Actor -> World -> Profile -> Profile -> Html
confirmPage actor w old new =
  let formatValue _ Null = missingValue
      formatValue Photo v = render photoPreview [escape (txt v kName),escape (txt v kData)]
      formatValue Employer v = maybe missingValue (\c -> escape (txt c kName)) (byId (asText v) (companies w))
      formatValue _ (Bool b) = if b then labelYes else labelNo
      formatValue kind (Array xs) =
        let item x = if kind == Positions then T.intercalate detailSeparator [txt x k | (k,_,_) <- jobSpec,has x k] else asText x
        in escape (fallback (T.intercalate newline (map item (V.toList xs))) missingValue)
      formatValue _ v = escape (asText v)
      row (key,label,kind) =
        let value p = field (if kind == Photo then field p kImages else p) key
            before = value old
            after = value new
        in if before == after then T.empty else render changeRow
               [label,formatValue kind before,formatValue kind after]
      rows = T.concat (map row (profileSpec actor ++ imageSpec actor))
  in if T.null rows then unchanged else render changesPanel [rows]

profileRoute :: Server -> Session -> Simulation -> Actor -> Input -> World -> IO Response
profileRoute server session sim actor input w = do
  let key = actorId actor
  let company = actorKind actor == kCompany
  let collection = if company then companies w else people w
  member <- maybe (reject status404 missingProfile) pure (byId key collection)
  let keys = [k | (k,_,_) <- profileSpec actor]
  let base = set kImages (record (entries (field member kImages))) (only keys member)
  let digest = decodeText (Hex.encode (SHA.hash (BL.toStrict (encode base))))
  let version = T.concat [pack (timeEpoch (timeline w)),hyphen,digest]
  let context = T.concat [hidden kActor key,hidden kSimulation (simId sim),hidden kVersion version]
  let link = if company then T.concat [routeCompany,urlPart key,routeHome] else T.concat [routeIn,urlPart key,rootPath]
  let cancel = render cancelLink [link]
  let saveEdit edit = storeSession server (sessionToken input) session {pendingEdit = edit}
  let pending = case pendingEdit session of
        Just (ProfileEdit who rev values token) | who==actor && rev==version -> Just (values,token)
        _ -> Nothing
  let previous = maybe base fst pending
  let checkSlug values status = do
        let slug = txt values kSlug
        let conflict m = identifier m /= key && elem slug [txt m kSlug,identifier m]
        check (T.null slug || not (any conflict collection)) status duplicateSlug
  if isGet input && route input == routeSimulantProfile then do
    let back = not (T.null (query input kBack))
    unless back (saveEdit Nothing)
    let values = if back then previous else base
    let title = if company then labelEditCompanyProfile else labelEditPersonProfile
    pure (page (Just Simulant) title (render profilePanel [context,editor actor w values,cancel]))
  else do
    let value = param (fields input)
    check (isPost input) status404 profileUnavailable
    check (value kActor == key && value kSimulation == simId sim && value kVersion == version)
      status409 staleProfile
    if route input == routeSimulantProfileConfirm then do
      next <- proposed input actor w previous
      checkSlug next status400
      token <- randomToken
      saveEdit (Just (ProfileEdit actor version next token))
      let body = render confirmPanel [confirmPage actor w base next,T.append context (hidden kToken token),cancel]
      pure (page (Just Simulant) labelConfirmChanges body)
    else case pending of
      Just (values,token) | route input == routeSimulantProfileUpdate && token == value kToken -> do
        checkSlug values status409
        let updated = patch (without keys member) (entries values)
        let after = if company then w {companies = replaceById updated collection} else w {people = replaceById updated collection}
        now <- currentTime server sim w
        saveWorld server sim (trackChanges now w after)
        saveEdit Nothing
        pure (redirect link)
      _ -> reject status409 mustConfirm


-- HTTP routing
currentTime :: Server -> Simulation -> World -> IO Timestamp
currentTime server sim world = do
  now <- readClock (clockPath server)
  pure (if mode server == Portal then simulationTime sim now world else now)

redirectFeed :: Server -> Session -> IO Response
redirectFeed server session = do
  target <- canonicalFeed server session
  pure (redirect target)

appPath :: Route -> Bool
appPath path = elem path [rootPath,routeIndexHtml] || elem (T.takeWhile (/= '/') (T.drop (T.length rootPath) path)) appPaths

isFeed :: Route -> Bool
isFeed path = case T.splitOn rootPath (T.dropAround (== '/') path) of
  [part] -> part == kFeed
  [prefix,slug,part] -> prefix == kIn && not (T.null slug) && part == kFeed
  _ -> False

static :: Server -> Input -> IO Response
static server input = do
  let path = route input
  let missing = reject status404 labelNotFound
  let send mime file = do
        bytes <- BS.readFile (T.unpack file)
        pure (responseLBS status200 [(hContentType,utf8 mime)] (BL.fromStrict bytes))
  if not (isGet input) then missing
  else if path == routeAppJs then send scriptMime kAppJs
  else if path == routeStyleCss then send cssMime kStyleCss
  else if path == routeDataViewsJson then send jsonMime viewFile
  else if appPath path then send htmlMime kIndexHtml
  else case T.stripPrefix routeAssets path of
    Nothing -> missing
    Just key -> do
      let asset = field (assets server) key
      check (asset /= Null) status404 labelNotFound
      pure (responseLBS status200 [(hContentType,utf8 (txt asset kType))] (BL.fromStrict (utf8 (txt asset kContent))))

portalRoute :: Server -> Input -> IO Response
portalRoute server input = do
  session <- getSession server input
  let path = route input
  let getPage = isGet input
  let key = query input kSimulation
  let legacy = elem path [routeLogin,routeLoginSlash]
  let routeRequest
        | legacy = pure (redirect routeUserLogin)
        | getPage && path == routeHealth = pure (responseLBS status200 [] (BL.fromStrict (utf8 kOk)))
        | getPage && elem path [routeAppJs,routeStyleCss] = static server input
        | getPage && path == routeUserLogin = case session of
            Just s | role s == User -> redirectFeed server s
            Just _ -> pure (redirect routeAccount)
            Nothing -> do
              let forget = sessionToken input == signedOutMarker
              let response = userLogin key forget status200 T.empty
              pure (if forget then cookie server T.empty expiredCookie response else response)
        | getPage && path == routeSimulationsSlash = pure (redirect (T.append routeSimulations (decodeText (rawQueryString (request input)))))
        | getPage && path == routeSimulations = do
            version <- lookupSim server key
            case version of
              _ | isJust session -> pure (redirect routeAccount)
              Just s | simStatus s == Running -> pure (loginPage version status200 T.empty)
              _ | query input kAdmin == enabled -> pure (loginPage Nothing status200 T.empty)
              _ -> simulationList server
        | isPost input && elem path [routeSimulations,routeUserLogin] = login server input
        | otherwise = case session of
            Nothing -> do
              check (getPage && not (T.isPrefixOf routeApi path)) status401 signInRequired
              pure (redirect (if path /= rootPath && appPath path then routeUserLogin else routeSimulations))
            Just s -> signedRoute server s input
  routeRequest

signedRoute :: Server -> Session -> Input -> IO Response
signedRoute server session input = do
  let path = route input
  let r = role session
  let home = case r of
        Admin -> routeAdmin
        User -> routeFeed
        Simulant -> routeSimulant
  let account = isGet input && elem path [rootPath,routeAccount]
  version <- lookupSim server (fromMaybe T.empty (selected session))
  let open = maybe False (\s -> simStatus s == Running) version
  let routeRequest
        | isPost input && path == routeLogout = logout server input session
        | r /= Admin && not open = do
            check (isGet input && not (T.isPrefixOf routeApi path)) status409 pausedSimulation
            let name = maybe labelThisSimulation simName version
            pure (page (Just r) labelSimulationPaused (render pausedPanel [escape name]))
        | account && r == User && path == routeAccount = do
            feed <- canonicalFeed server session
            let name = maybe T.empty simName version
            pure (page (Just r) labelYourSimulation (render accountPanel [escape name,feed]))
        | account = pure (redirect home)
        | path == routeAdmin || T.isPrefixOf routeAdminSlash path = adminRoute server session input
        | otherwise = case version of
            Nothing -> pure (redirect routeAdmin)
            Just sim | r == Simulant -> npcRoute server sim session input
            Just sim -> appRoute server sim (Just session) Ali input
  routeRequest

npcRoute :: Server -> Simulation -> Session -> Input -> IO Response
npcRoute server sim session input = do
  let path = route input
  let pick = routeSimulantNpcs
  let permitted = elem path npcPages || any (\prefix -> T.isPrefixOf prefix path) npcPaths
  let routeRequest
        | isGet input && path == pick = do
            w <- readWorld server sim
            pure (npcList sim w)
        | isPost input && path == routeSimulantSelect = do
            let value = param (fields input)
            check (value kSimulation == simId sim) status409 chooseActive
            w <- readWorld server sim
            let key = value kActor
            let kind = value kKind
            let actor = if kind == kCompany then Company key else Person key
            let members = if kind == kCompany then companies w else people w
            check (kind == actorKind actor && isJust (byId key members)) status400 invalidNpc
            storeSession server (sessionToken input) session {identity = Just actor,pendingEdit = Nothing}
            pure (redirect (feedPath actor w))
        | otherwise = case identity session of
            Nothing -> do
              check (isGet input && not (T.isPrefixOf routeApi path)) status409 selectFirst
              pure (redirect pick)
            Just actor
              | isGet input && path == routeSimulant -> redirectFeed server session
              | elem path [routeSimulantProfile,routeSimulantProfileConfirm,routeSimulantProfileUpdate] ->
                  profileRoute server session sim actor input =<< readWorld server sim
              | (isPost input && path == routeApiAction) || (isGet input && (permitted || isFeed path)) ->
                  appRoute server sim (Just session) actor input
              | otherwise -> reject status403 forbiddenPage
  routeRequest

update :: Server -> Simulation -> Maybe Session -> Actor -> Input -> World -> IO Response
update server sim session actor input before = do
  let portal = mode server == Portal
  let value = header (request input)
  when portal (do
    check (simStatus sim == Running && simId sim == value (headerName headerXSimulation)) status409 chooseActive
    let expected = if actor == Ali then T.empty else actorId actor
    check (expected == value (headerName headerXActor)) status409 changedActor
    let epoch = readMaybe (T.unpack (fallback (value (headerName headerXTimeline)) emptyEpoch))
    check (epoch == Just (timeEpoch (timeline before))) status409 staleEpoch)
  command <- maybe (reject status400 labelInvalidAction) pure (decodeStrict' (bodyBytes input))
  action <- either throwIO pure (parseAction command)
  check (allowed actor action) status403 forbiddenAction
  now <- currentTime server sim before
  (result,after) <- either throwIO pure (runStateT (apply actor now action) before)
  let saved = if portal then trackChanges now before after else after
  saveWorld server sim saved
  let view = appState session actor now saved
  pure (json status200 (record [(kResult,result),(kState,view)]))

appRoute :: Server -> Simulation -> Maybe Session -> Actor -> Input -> IO Response
appRoute server sim session actor input = do
  let path = route input
  let getPage = isGet input
  let routeRequest
        | getPage && isFeed path && isJust session = do
            w <- readWorld server sim
            let canonical = feedPath actor w
            if canonical == path then static server input
            else pure (redirect (T.append canonical (decodeText (rawQueryString (request input)))))
        | getPage && T.isPrefixOf routeP path = do
            w <- readWorld server sim
            let key = decodeText (urlDecode False (utf8 (T.dropAround (=='/') (T.drop (T.length routeP) path))))
            check (isJust (byId key (posts w))) status404 labelPostUnavailable
            let location = T.concat [routeFeedUpdate,urlPart key,rootPath]
            pure (responseLBS status302 [(hLocation,utf8 location)] BL.empty)
        | getPage && elem path [routeApiState,routeApiMessages] = do
            w <- readWorld server sim
            now <- currentTime server sim w
            let context = [(kSimulationId,String (simId sim)) | isJust session] ++ [(kActor,String (actorId actor)) | actor /= Ali]
            let inbox = record (context ++ [(kTimelineEpoch,toJSON (timeEpoch (timeline w))),(kMessages,toJSON (mailbox actor now w))])
            let response = json status200 (if path == routeApiMessages then inbox else appState session actor now w)
            pure (withHeader hDate (format dateFormat (utc now)) response)
        | isPost input && path == routeApiAction = update server sim session actor input =<< readWorld server sim
        | getPage && path == routeApiProfilePdf = do
            w <- readWorld server sim
            let headers = [(hContentType,utf8 pdfMime),((headerName headerContentDisposition),utf8 pdfAttachment)]
            pure (responseLBS status200 headers (BL.fromStrict (profilePDF (profile w))))
        | otherwise = static server input
  routeRequest

application :: Server -> Application
application server req respond = do
  let handle = do
        time <- readClock (clockPath server)
        input <- readInput server req time
        let dispatch _ = case mode server of
              Standalone -> appRoute server (initial time) Nothing Ali input
              Portal -> portalRoute server input
        response <- withMVar (queue server) dispatch
        let datedHeaders headers = if isJust (lookup hDate headers) then headers else (hDate,utf8 (format dateFormat (utc time))) : headers
        pure (mapResponseHeaders datedHeaders response)
  let failure e = pure (errorResponse e)
  let ioFailure e = do
        TextIO.hPutStrLn stderr (pack (e :: IOException))
        pure (errorResponse (Failure status500 storageFailure))
  response <- catch (catch handle failure) ioFailure
  let csp = if appPath (decodeText (rawPathInfo req)) then appCsp else portalCsp
  let safety = [((headerName headerXContentTypeOptions),utf8 kNosniff),((headerName headerXFrameOptions),utf8 labelDENY),
                ((headerName headerContentSecurityPolicy),utf8 csp),(hCacheControl,utf8 cmdNoStore)]
  respond (mapResponseHeaders (safety ++) response)


-- One-page profile export
profilePDF :: Profile -> FileBytes
profilePDF person =
  let value = txt person
      position job = [T.concat [txt job kTitle,titleSeparator,txt job kCompany],txt job kDescription]
      heading = [value kName,value kHeadline,T.concat [value kCity,listSeparator,value kCountry],value kEmail]
      experience = concatMap position (items person kExperience)
      skills = T.intercalate listSeparator (map asText (items person kSkills))
      rows = heading ++ [T.empty,labelExperience] ++ experience ++ [T.empty,labelEducation,value kEducation,T.empty,labelSkills,skills]
      sanitize c
        | elem c ['\\','(',')'] = T.pack ['\\',c]
        | c < ' ' || c > '~' = space
        | otherwise = T.singleton c
      append (done,line) word =
        let next = if T.null line then word else T.concat [line,space,word]
        in if T.length next > pdfWidth then (line:done,word) else (done,next)
      wrap row =
        let wordsInRow = T.splitOn space (T.concatMap sanitize (normalize NFKD row))
            (done,line) = foldl append ([],T.empty) wordsInRow
        in reverse (line:done)
      shown = take pdfHeight (concatMap wrap rows)
      content = render pdfBody [T.intercalate pdfNextLine [render pdfLine [line] | line <- shown]]
      objects = pdfObjects ++ [render pdfStream [pack (T.length content),content]]
      write (pdf,offsets) (i,obj) =
        let offset = T.justifyRight offsetWidth '0' (pack (T.length pdf))
        in (T.append pdf (render pdfObject [pack i,obj]),T.concat [offsets,offset,pdfIndexLine])
      (body,table) = foldl write (pdfHeader,T.empty) (zip [firstPdfObject..] objects)
  in utf8 (T.append body (render pdfTrailer [table,pack (T.length body)]))
