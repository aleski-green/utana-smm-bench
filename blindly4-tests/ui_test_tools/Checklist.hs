{-# LANGUAGE ForeignFunctionInterface #-}
module Main where

import Data.Char (isDigit, toUpper)
import Data.List (findIndex, intercalate)
import Foreign.C.String (CString, withCString)
import Foreign.C.Types (CInt(..))
import GHC.Clock (getMonotonicTimeNSec)
import System.Directory (renameFile)
import System.Environment (getArgs)
import System.IO (hReady, stdin)
import System.IO.Error (catchIOError, isEOFError)

type TestName = String
type Attempts = Int
data Status = Queued | Running | Passed | Failed | Stopped | Skipped deriving (Eq, Show)
data Test = Test TestName Status Attempts
data Mode = Active | Paused | Stopping | Cancelled | Finished | Incomplete deriving (Eq, Show)
data Panel = Panel { tests :: [Test], mode :: Mode, folded :: Bool }
data Button = None | Fold | Close | TogglePause | Stop deriving Enum

-- One line per event from Lean. Case names are the identifiers from tests.lean.
receive :: Panel -> [String] -> Panel
receive panel ("plan":names) = panel { tests = [Test name Queued 0 | name <- names] }
receive panel [event,name] = panel { tests = map update (tests panel) }
  where
    update t@(Test key _ n)
      | key /= name = t
      | event == "start" = Test key Running (n+1)
      | event == "pass" = Test key Passed n
      | event == "fail" = Test key Failed n
      | otherwise = t
receive panel ["finish"] =
  let pending (Test _ s _) = s == Queued || s == Running
      end (Test key Running n) = Test key Stopped n
      end (Test key Queued n) = Test key Skipped n
      end other = other
      result
        | mode panel == Stopping = Cancelled
        | any pending (tests panel) = Incomplete
        | otherwise = Finished
  in panel { mode = result, tests = map end (tests panel) }
receive panel _ = panel

command :: FilePath -> String -> IO ()
command path value = do
  let tmp = path ++ ".tmp"
  writeFile tmp value
  renameFile tmp path

handle :: FilePath -> Panel -> Button -> IO (Maybe Panel)
handle path panel action = case action of
  Close -> do
    if mode panel == Paused then command path "run" else pure ()
    pure Nothing
  Fold -> pure (Just panel { folded = not (folded panel) })
  Stop -> change "stop" Stopping
  TogglePause | mode panel == Paused -> change "run" Active
              | otherwise -> change "pause" Paused
  None -> pure (Just panel)
  where
    change cmd next = do
      command path cmd
      pure (Just panel {mode = next})

title :: TestName -> String
title name =
  let parts = words [if c == '/' then ' ' else c | c <- name]
      visible = [part | part <- parts, not (all isDigit part), part /= "participants"]
      friendly c = if c == '-' || c == '_' then ' ' else c
  in case map friendly (intercalate " · " visible) of
    [] -> name
    c:cs -> toUpper c : cs

type Color = String
type Pixel = CInt
foreign import ccall unsafe "panelOpen" open :: CString -> Pixel -> IO ()
foreign import ccall unsafe "panelBegin" begin :: Pixel -> IO ()
foreign import ccall unsafe "panelList" list :: Pixel -> Pixel -> Pixel -> Pixel -> Pixel -> IO ()
foreign import ccall unsafe "panelLabel" labelAt :: CString -> CString -> CString -> Pixel -> Pixel -> Pixel -> Pixel -> IO ()
foreign import ccall unsafe "panelButton" buttonAt :: CString -> CInt -> Pixel -> Pixel -> Pixel -> CInt -> IO ()
foreign import ccall unsafe "panelShow" display :: IO ()
foreign import ccall unsafe "panelEvent" nextButton :: IO CInt

label :: Pixel -> Pixel -> Pixel -> Pixel -> Color -> String -> String -> IO ()
label x y width size color text hint =
  withCString text (\t -> withCString hint (\h -> withCString color (\c -> labelAt t h c x y width size)))

button :: Pixel -> Pixel -> Pixel -> Button -> String -> Bool -> IO ()
button x y width action text enabled = do
  let tag = fromIntegral (fromEnum action)
  withCString text (\t -> buttonAt t tag x y width (if enabled then 1 else 0))

rowHeight :: Pixel
rowHeight = 29

drawRow :: Mode -> (Pixel, Test) -> IO ()
drawRow state (index, Test name status attempts) = do
  let y = index * rowHeight + 5
  let (symbol,color) = case status of
        Passed -> ("☑","systemGreenColor")
        Failed -> ("☒","systemRedColor")
        Running | state == Paused -> ("Ⅱ","systemOrangeColor")
                | otherwise -> ("◷","systemBlueColor")
        _ -> ("☐","secondaryLabelColor")
  let message = if status == Running && state == Paused then "Paused" else show status
  label 12 (y-3) 22 16 color symbol message
  label 36 y 196 12 "labelColor" (title name) name
  label 239 y 68 12 color message ""
  label 332 y 36 12 "labelColor" (show attempts) ""

draw :: String -> Panel -> IO ()
draw target panel = do
  let rows = tests panel
  let total = length rows
  let passed = length [() | Test _ Passed _ <- rows]
  let summary = show passed ++ "/" ++ show total ++ " passed"
  let state = mode panel
  let visible = fromIntegral (min total 7) * rowHeight
  let muted = "secondaryLabelColor"
  begin (if folded panel then 38 else 109 + visible)
  label 12 10 80 14 "systemBlueColor" "Blindly4" ""
  label 98 12 64 11 muted target ""
  label 168 11 108 12 "labelColor" summary ""
  button 280 3 56 Fold (if folded panel then "+" else "−") True
  button 332 3 48 Close "×" True
  if folded panel then pure () else do
    label 36 42 175 11 muted "Test" ""
    label 239 42 68 11 muted "Status" ""
    label 314 42 65 11 muted "Attempts" ""
    let enabled = state == Active || state == Paused
    let caption = case state of
          Active -> "SimKedin"
          Cancelled -> "Stopped"
          _ -> show state
    label 12 (visible+75) 155 12 muted caption ""
    button 184 (visible+66) 104 TogglePause (if state == Paused then "Resume" else "Pause") enabled
    button 290 (visible+66) 84 Stop "Stop" enabled
    let active (Test _ s _) = s == Running
    let focus = case findIndex active rows of
          Nothing -> -1
          Just i -> fromIntegral i * rowHeight
    list 61 visible (fromIntegral total * rowHeight) focus rowHeight
    mapM_ (drawRow state) (zip [0..] rows)
  display

readEvent :: IO [String]
readEvent = catchIOError poll onError
  where
    poll = do
      ready <- hReady stdin
      if ready then fmap words getLine else pure []
    onError e = if isEOFError e then pure ["finish"] else ioError e

run :: FilePath -> String -> Panel -> IO ()
run path target = loop Nothing
  where
    loop deadline panel = do
      now <- getMonotonicTimeNSec
      if maybe False (now >=) deadline then pure () else do
        event <- if deadline == Nothing then readEvent else pure []
        let current = receive panel event
        if null event then pure () else draw target current
        let end = if event == ["finish"] then Just (now + 15 * 1000000000) else deadline
        action <- nextButton
        if action == 0 then loop end current else do
          next <- handle path current (toEnum (fromIntegral action))
          case next of
            Nothing -> pure ()
            Just updated -> do
              draw target updated
              loop end updated

main :: IO ()
main = do
  [path,target] <- getArgs
  withCString "Blindly4 Checklist" (\t -> open t 386)
  run path target (Panel [] Active False)
