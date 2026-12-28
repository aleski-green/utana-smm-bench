import Lean
open Lean System

/- Run from blindly4-tests/simkedin/ on macOS with Chrome, Node.js, Rust, Lean 4, GHC and Cabal.
   git -C ../.. submodule update --init --recursive
   ../blindly4/macos/build.sh
   build=$(mktemp -d) && lean -o "$build/preps.olean" preps.lean && LEAN_PATH="$build" lean --run tests.lean

   The floating checklist is on by default. Set BLINDLY4_WIDGET=0 for terminal only.
   Optional overrides: BLINDLY4_BIN, SIMKEDIN_DIR, CHROME_BIN and CASE
   (comma-separated case-name substrings). Each run uses a temporary Chrome
   profile and a fresh S1 server. For the login case on Railway, set
   SIMKEDIN_LOGIN_BASE_URL and SIMKEDIN_USER_PASSWORD, then run run.sh. -/
namespace Sim

-- One checklist per suite. Only case names and results go to the window.
structure Checklist where
  control : Option FilePath := none
  alive : IO Bool := pure false
  send : List String → IO Unit := fun _ => pure ()

-- macOS needs the executable to remain present while the final results are visible.
def checklistBinary (buildDir : FilePath) : IO FilePath := do
  let some home <- IO.getEnv "HOME" | throw <| IO.userError "Missing HOME"
  let tools : FilePath := "../ui_test_tools"
  let source <- IO.FS.readFile (tools / "Checklist.hs")
  let bridge <- IO.FS.readFile (tools / "AppKit.m")
  let cache := FilePath.mk home / "Library" / "Caches" / "Blindly4-tests"
  let binary := cache / s!"checklist-{hash (source,bridge)}"
  if <- binary.pathExists then return binary
  IO.FS.createDirAll cache
  let tmp := buildDir / "checklist"
  let build <- IO.Process.output {
    cmd := "ghc"
    cwd := some tools
    args := #["-v0","-outputdir",buildDir.toString,"-pgmc","/usr/bin/clang","-pgml","/usr/bin/clang",
      "-optc-fobjc-arc","-framework","AppKit","Checklist.hs","AppKit.m","-o",tmp.toString]}
  if build.exitCode != 0 then throw <| IO.userError build.stderr
  IO.FS.rename tmp binary
  return binary

def openChecklist (dir : FilePath) (remote : Bool) (titles : List String) : IO Checklist := do
  if (<- IO.getEnv "BLINDLY4_WIDGET") == some "0" then return {}
  let dir <- IO.FS.realPath dir
  let control := dir / "control"
  IO.FS.writeFile control "run"
  try
    let binary <- checklistBinary dir
    let target := if remote then "Remote" else "Local"
    let panel <- IO.Process.spawn {
      cmd := binary.toString
      args := #[control.toString, target]
      stdin := .piped, stdout := .null, stderr := .null
      env := #[("SIMKEDIN_USER_PASSWORD", none)]}
    let alive : IO Bool := do return (<- panel.tryWait).isNone
    let send := fun (event : List String) => do
      try
        if <- alive then
          panel.stdin.putStrLn (String.intercalate " " event)
          panel.stdin.flush
      catch _ => pure ()
    send ("plan" :: titles)
    return {control := some control, alive, send}
  catch e =>
    IO.eprintln s!"Checklist unavailable: {e}"
    return {}

-- Pause between native actions. Let the usual finally blocks clean up on Stop.
def Checklist.check (panel : Checklist) : IO Bool := do
  let some file := panel.control | return false
  let mut paused := false
  repeat
    match <- IO.FS.readFile file with
    | "pause" =>
      if !(<- panel.alive) then return paused
      paused := true
      IO.sleep 100
    | "stop" => throw <| IO.userError "Blindly4 run stopped"
    | _ => return paused
  return paused

structure Session where
  bin : String
  pid : String
  base : String
  dir : FilePath
  panel : Checklist
abbrev Journey := ReaderT Session IO
abbrev Test := String × Journey Unit

def profile := "/in/muhammad-ali-3b773b240/"
def activity (tab : String) := profile ++ "recent-activity/" ++ tab ++ "/"
def source := "/feed/update/post2/"
def sourceText := "Last-mile delivery and warehouse planning are priorities for our next quarter."
def imageName := "handover.svg"

def require (ok : Bool) (message : String) : IO Unit :=
  unless ok do throw <| IO.userError message

def shell (cmd : String) (args : Array String) : IO String := do
  let o <- IO.Process.output {cmd, args}
  require (o.exitCode == 0) s!"{cmd} {args}: {o.stderr} {o.stdout.take 350}"
  return o.stdout

def beforeAction : Journey Unit := do
  let s <- read
  if <- s.panel.check then
    discard <| shell s.bin #["activate","--pid",s.pid]

def ax (cmd : String) (args : Array String := #[]) : Journey Json := do
  let s <- read
  beforeAction
  let msg <- shell s.bin (#[cmd, "--pid", s.pid] ++ args)
  IO.ofExcept (Json.parse msg)

def key (k : String) : Journey Unit := do
  discard <| ax "key" #["--key",k]
  IO.sleep 75

def field (n : Json) (k : String) := (n.getObjValAs? String k).toOption.getD ""

def visit (route : String) : Journey Unit := do
  let url := (<- read).base ++ route
  for _ in [:3] do
    discard <| ax "activate"
    key "command+l"
    let bar <- ax "focused"
    if field bar "role" == "AXTextField" && (field bar "title" == "Address and search bar" || field bar "description" == "Address and search bar") then
      key "command+a"
      discard <| ax "paste" #["--text",url]
      let entered := field (<- ax "focused") "value"
      if entered == url || "http://" ++ entered == url || "https://" ++ entered == url then
        key "enter"
        IO.sleep 450
        return
    key "escape"
  throw <| IO.userError s!"Could not enter local URL {url} into Chrome"


def reload : Journey Unit := do
  key "command+r"
  IO.sleep 350

structure Hit where
  path : String
  node : Json
  deriving Inhabited

partial def scan (n : Json) (p : String) (web : Bool)
    (accept : Json → Bool) : Array Hit := Id.run do
  let inside := web || field n "role" == "AXWebArea"
  let mut hits := if inside && accept n then #[⟨p,n⟩] else #[]
  for (c,i) in ((n.getObjValAs? (Array Json) "children").toOption.getD #[]).zipIdx do
    hits := hits ++ scan c (if p.isEmpty then toString i else s!"{p}.{i}") inside accept
  return hits

def tree : Journey Json := do
  beforeAction
  let s <- read
  -- Discard per-node macOS attribute catalogs before interpreting the AX tree in Lean.
  -- Preserve every child and its index, including unnamed layout groups.
  let compact := r#"
    const [binary, pid] = process.argv.slice(1);
    const args = ['tree', '--pid', pid, '--depth', '56', '--max-nodes', '10000'];
    const raw = require('node:child_process').execFileSync(binary, args, {maxBuffer: 128 * 1024 * 1024});
    const reply = JSON.parse(raw);
    if (reply.truncated) throw Error('Incomplete AX tree');
    process.stdout.write(JSON.stringify(reply.tree, ['role','title','description','value','children']));
  "#
  IO.ofExcept <| Json.parse (<- shell "node" #["-e",compact,s.bin,s.pid])

def named (n : Json) (label : String) :=
  ["title","description","value"].any fun k => field n k == label

def locate (description : String) (accept : Json → Bool) (attempts := 5) : Journey Hit := do
  for _ in [:attempts] do
    let hits := scan (<- tree) "" false accept
    if let some hit := hits[0]? then return hit
    IO.sleep 150
  throw <| IO.userError s!"AX control or evidence missing: {description}"

def see (label : String) (attempts := 5) : Journey Unit := do
  discard <| locate label (named · label) attempts

def absent (label : String) : Journey Unit := do
  require ((scan (<- tree) "" false (named · label)).isEmpty) s!"Unexpected AX evidence: {label}"

/-- An OS help tag can temporarily precede the Chrome window in the application tree.
    For local discovery tests recheck the control identity before focusing it.
    Cross-app replays keep literal paths and never use this recovery. -/
def focusHit (h : Hit) : Journey Unit := do
  let suffix := String.intercalate "." (h.path.splitOn ".").tail!
  let paths := [h.path,"0." ++ suffix,"1." ++ suffix]
  for path in paths do
    try
      let n <- ax "inspect" #["--path",path]
      if field n "role" == field h.node "role" && field n "title" == field h.node "title" && field n "description" == field h.node "description" then
        discard <| ax "focus" #["--path",path]
        return
    catch _ => pure ()
  throw <| IO.userError s!"Control moved before focus: {field h.node "role"} {field h.node "title"}"

def activate (h : Hit) : Journey Unit := do
  focusHit h
  key (if field h.node "role" == "AXButton" then "space" else "enter")

def press (label : String) : Journey Unit := do
  activate (<- locate label fun n => named n label && ["AXButton","AXLink","AXMenuItem","AXPopUpButton"].contains (field n "role"))

def fill (role label value : String) : Journey Unit := do
  let h <- locate (role ++ " " ++ label) fun n => field n "role" == role && (label.isEmpty || named n label)
  focusHit h
  key "command+a"
  discard <| ax "paste" #["--text",value]

def nativeMatches (role : String) (depth : Nat) : Journey (Array Json) := do
  let reply <- ax "find" #["--role",role,"--limit","10","--depth",toString depth]
  return (reply.getObjValAs? (Array Json) "matches").toOption.getD #[]

/-- These web-relative paths come from the captured LinkedIn and SimKedin controls.
    Check both role and name at the exact path before sending the key. -/
inductive Anchor | composer | apply | note | avatar | cover | intro | reaction | submitComment
def pressAnchor (control : Anchor) : Journey Unit := do
  let (suffix,role,label) := match control with
    | .composer => ("0.5.0.1.0.0.1","AXButton","Start a post")
    | .apply    => ("0.5.1.2.0.7","AXButton","Easy Apply to this job")
    | .note     => ("0.1.2","AXLink","Add a note")
    | .avatar   => ("0.5.0.0.0.0.0.2","AXLink","Profile photo")
    | .cover    => ("0.5.0.0.0.0.0.1.0","AXButton","Edit background image")
    | .intro    => ("0.5.0.0.0.0.0.3","AXLink","Edit intro")
    | .submitComment => ("0.5.0.1.0.0.19.0","AXButton","Comment")
    | .reaction => ("0.5.0.1.0.0.8","AXButton","Reaction button state: no reaction")
  let some web := (<- nativeMatches "AXWebArea" 14)[0]? | throw <| IO.userError "Missing browser WebArea"
  let path := field web "path" ++ "." ++ suffix
  let n <- ax "inspect" #["--path",path]
  require (field n "role" == role && named n label) s!"Expected {role} {label} at {path}"
  activate ⟨path,n⟩

def chooseFile (name : String) : Journey Unit := do
  let path := ((<- read).dir / name).toString
  for _ in [:30] do
    if !(<- nativeMatches "AXSheet" 5).isEmpty then break
    IO.sleep 150
  require (!(<- nativeMatches "AXSheet" 5).isEmpty) "File picker did not appear"
  key "command+shift+g"
  for _ in [:25] do
    if field (<- ax "focused") "role" == "AXTextField" then break
    IO.sleep 100
  require (field (<- ax "focused") "role" == "AXTextField") "Go to Folder field did not receive focus"
  key "command+a"
  discard <| ax "paste" #["--text",path]
  IO.sleep 350
  key "enter"
  IO.sleep 450
  let sheet := (<- nativeMatches "AXSheet" 5)[0]?
  if let some dialog := sheet then
    let reply <- ax "find" #["--title","Open","--role","AXButton","--depth","10","--limit","30"]
    let buttons := (reply.getObjValAs? (Array Json) "matches").toOption.getD #[]
    let some button := buttons.find? (fun b => named b "Open" && (field b "path").startsWith (field dialog "path" ++ ".")) | throw <| IO.userError "File picker Open button missing"
    discard <| ax "press" #["--path",field button "path"]
  for _ in [:25] do
    if (<- nativeMatches "AXSheet" 5).isEmpty then return
    IO.sleep 100
  throw <| IO.userError s!"File picker did not accept {name}"

def checkedProfilePDF : Journey Unit := do
  let file := (<- read).dir / "Profile.pdf"
  for _ in [:24] do
    if <- file.pathExists then
      let bytes <- IO.FS.readBinFile file
      require (bytes.extract 0 5 == "%PDF-".toUTF8 && bytes.size > 300) "Invalid profile PDF"
      return
    IO.sleep 150
  throw <| IO.userError "Chrome did not download Profile.pdf"

/-- Profile image bytes are decorative and have no AX description. Pair a visible
    reloaded profile control with an independent persisted-file content check. -/
def imageStored (kind : String) : Journey Unit := do
  let s <- read
  let state <- IO.ofExcept <| Json.parse (<- IO.FS.readFile (s.dir / "simulations" / "simulated-data-s1.json"))
  let img := (((state.getObjValD "profile").getObjValD "images").getObjValD kind)
  let expected <- shell "base64" #["-i",(s.dir / imageName).toString]
  require (field img "name" == imageName && field img "data" == "data:image/svg+xml;base64," ++ expected.trimAscii.toString) s!"Wrong {kind} file"

def setClock (dir : FilePath) (seconds : Nat) : IO Unit := do
  IO.FS.writeFile (dir / "timeMachine.tmp") s!"now = {seconds}\n"
  IO.FS.rename (dir / "timeMachine.tmp") (dir / "timeMachine.toml")

def oneSecondBeforeDue : Journey Unit := do
  setClock (<- read).dir 1925197199

def advanceToDue : Journey Unit := do
  setClock (<- read).dir 1925197200

def assertRoute (route : String) : Journey Unit := do
  key "command+l"
  try
    let url := field (<- ax "focused") "value"
    let expected := (<- read).base ++ route
    require (url == expected || "http://" ++ url == expected || "https://" ++ url == expected) s!"Expected {expected}, reached {url}"
  finally key "escape"

/-- Select the action in the smallest AX group containing the specified evidence. -/
def pressInRow (marker label : String) : Journey Unit := do
  let roleIs (n : Json) := field n "role" == "AXButton" || field n "role" == "AXLink"
  let h <- locate marker (named · marker)
  let root <- tree
  let mut parts := h.path.splitOn "."
  while !parts.isEmpty do
    let mut n := root
    for part in parts do
      let children := (n.getObjValAs? (Array Json) "children").toOption.getD #[]
      n := children[part.toNat!]?.getD Json.null
    let hits := scan n (String.intercalate "." parts) true fun x => roleIs x && named x label
    if hits.size == 1 then return <- activate hits[0]!
    parts := parts.dropLast
  throw <| IO.userError s!"Missing row action {label} for {marker}"

def markedProfile (about : String) : Journey Bool := do
  let h <- locate about (named · about)
  return ["title","value","description"].any fun k => (field h.node k).contains "<prompt>"

def assertAttached (text : String) : Journey Unit := do
  let s <- read
  let state <- IO.ofExcept <| Json.parse (<- IO.FS.readFile (s.dir / "simulations" / "simulated-data-s1.json"))
  let rows := ["posts","scheduled"].flatMap fun k => ((state.getObjValAs? (Array Json) k).toOption.getD #[]).toList
  let some p := rows.find? (fun p => field p "text" == text) | throw <| IO.userError "Missing publication"
  let expected <- shell "base64" #["-i",(s.dir / imageName).toString]
  require (field (p.getObjValD "image") "data" == "data:image/svg+xml;base64," ++ expected.trimAscii.toString) "Incorrect post attachment"

def webHit (suffix : String) : Journey Hit := do
  let some web := (<- nativeMatches "AXWebArea" 14)[0]? | throw <| IO.userError "Missing web area"
  let path := field web "path" ++ "." ++ suffix
  return ⟨path, <- ax "inspect" #["--path",path]⟩

def activatePath (suffix role label : String) : Journey Unit := do
  let h <- webHit suffix
  require (field h.node "role" == role && (label.isEmpty || named h.node label)) s!"Unexpected control at {suffix}: {h.node.compress.take 200}"
  activate h

def fillPath (suffix value : String) : Journey Unit := do
  let h <- webHit suffix
  require (["AXTextArea","AXTextField"].contains (field h.node "role")) s!"Expected editable field at {suffix}"
  focusHit h
  key "command+a"
  discard <| ax "paste" #["--text",value]

def lastControl (role label : String) : Journey Hit := do
  let hits := scan (<- tree) "" false fun n => field n "role" == role && named n label
  let some h := hits.back? | throw <| IO.userError s!"Missing {role} {label}"
  return h

def chooseMention (entity : String) : Journey Unit := do
  -- Navigate the same suggestions a keyboard user sees, checking the actual
  -- focused entity before accepting a mention.
  for _ in [:8] do
    key "down"
    let option <- ax "focused"
    if (field option "title").startsWith (entity ++ " ") || named option entity then
      key "enter"
      let editor <- ax "focused"
      require ((field editor "value").contains entity) s!"Mention {entity} did not enter the editor"
      return
  throw <| IO.userError s!"Missing mention suggestion: {entity}"


def seeLink (name route : String) : Journey Unit := do
  press name
  assertRoute route

def followMention (name route : String) : Journey Unit := do
  let h <- locate ("linked mention " ++ name) fun n =>
    field n "role" == "AXLink" &&
    (field n "title" == "View company: " ++ name || field n "title" == "View " ++ name ++ "’s profile") &&
    !(scan n "" true (fun child => field child "role" == "AXStaticText" && named child name)).isEmpty
  activate h
  assertRoute route

def clipboardPost (route : String) : Journey Unit := do
  let copied <- shell "pbpaste" #[]
  let base := (<- read).base
  require (copied.startsWith (base ++ "/p/")) "Clipboard did not contain a local post share link"
  visit (copied.drop base.length).toString
  assertRoute route
  reload

def fixtureText (postId : String) : Journey String := do
  let s <- read
  let state <- IO.ofExcept <| Json.parse (<- IO.FS.readFile (s.dir / "simulations" / "simulated-data-s1.json"))
  let posts := (state.getObjValAs? (Array Json) "posts").toOption.getD #[]
  let some post := posts.find? (fun p => field p "id" == postId) | throw <| IO.userError "Missing fixture"
  return field post "text"

def ancestorControl (h : Hit) (label : String) : Journey Hit := do
  let root <- tree
  let mut parts := h.path.splitOn "."
  -- Search the editor or comment row, stopping before adjacent threads.
  for _ in [:3] do
    let mut n := root
    for p in parts do
      n := ((n.getObjValAs? (Array Json) "children").toOption.getD #[])[p.toNat!]?.getD Json.null
    let buttons := scan n (String.intercalate "." parts) true fun x =>
      field x "role" == "AXButton" && (named x label || (field x "title").startsWith (label ++ " "))
    if let some button := buttons.back? then return button
    parts := parts.dropLast
  throw <| IO.userError s!"Missing control {label}"

def pressThreadControl (text label : String) : Journey Unit := do
  let h <- locate text fun n => field n "role" == "AXStaticText" && named n text
  activate (<- ancestorControl h label)

def assertThreadControl (text label : String) : Journey Unit := do
  let h <- locate text fun n => field n "role" == "AXStaticText" && named n text
  discard <| ancestorControl h label

def pressEditorControl (label : String) : Journey Unit := do
  activate (<- ancestorControl (<- lastControl "AXTextArea" "Text editor for creating comment") label)

def storedComments : Journey (Array Json) := do
  let s <- read
  let state <- IO.ofExcept <| Json.parse (<- IO.FS.readFile (s.dir / "simulations" / "simulated-data-s1.json"))
  let posts := (state.getObjValAs? (Array Json) "posts").toOption.getD #[]
  let some post := posts.find? (fun p => field p "id" == "post4") | throw <| IO.userError "Missing discussion"
  return (post.getObjValAs? (Array Json) "comments").toOption.getD #[]

def verifyParent (body parentText : String) : Journey Unit := do
  let comments <- storedComments
  let some parent := comments.find? (fun c => field c "text" == parentText) | throw <| IO.userError "Missing parent"
  require (comments.any (fun c => field c "text" == body && field c "parent" == field parent "id")) "Wrong reply parent"

def verifyCommentImage (body : String) : Journey Unit := do
  let expected <- shell "base64" #["-i",((<- read).dir / imageName).toString]
  require ((<- storedComments).any fun c => field c "text" == body && field (c.getObjValD "image") "data" == "data:image/svg+xml;base64," ++ expected.trimAscii.toString) "Wrong comment attachment"

inductive Participant | user | simulant deriving DecidableEq

/-- Two loopback hostnames share a world and keep separate browser session cookies. -/
def asParticipant (who : Participant) (journey : Journey Unit) : Journey Unit := do
  let s <- read
  let base := if who == .simulant then s.base.replace "127.0.0.1" "localhost" else s.base
  journey.run {s with base}

def testPassword := "blindly4-local-portal"

def loginParticipant (who : Participant) : Journey Unit := asParticipant who do
  visit "/simulations?simulation=default"
  fill "AXTextField" "Username" (if who == .user then "user" else "simulant")
  key "tab"
  discard <| ax "paste" #["--text",testPassword]
  press "Sign in"
  if who == .simulant then see "Choose an NPC"
  else
    see "Me" 80
    assertRoute (profile ++ "feed/")

inductive LoginCheck | expireSession | signedOut

/-- Only the test fixture uses DevTools. All sign-in and logout actions use Blindly4. -/
def checkLogin (step : LoginCheck) : Journey Unit := do
  beforeAction
  let s <- read
  let script := r#"
    const [portFile, origin, step] = process.argv.slice(1);
    const port = require('node:fs').readFileSync(portFile, 'utf8').split('\n')[0];
    async function check() {
      const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
      const page = tabs.find(t => t.type === 'page' && new URL(t.url).origin === origin);
      if (!page) throw Error('Missing SimKedin test tab');
      const ws = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((resolve,reject) => { ws.onopen = resolve; ws.onerror = reject; });
      let id = 0;
      function send(method, params = {}) {
        return new Promise((resolve,reject) => {
          const request = ++id;
          ws.onmessage = ({data}) => {
            const msg = JSON.parse(data);
            if (msg.id !== request) return;
            if (msg.error) reject(Error(method + ' failed'));
            else resolve(msg.result);
          };
          ws.send(JSON.stringify({id:request, method, params}));
        });
      }
      try {
        if (step === 'expire') {
          const cookies = async () => (await send('Network.getCookies', {urls:[origin]})).cookies;
          const hasSession = list => list.some(c => c.name === 'simkedin_session');
          if (!hasSession(await cookies())) throw Error('Missing initial session cookie');
          await send('Network.deleteCookies', {name:'simkedin_session',url:origin});
          if (hasSession(await cookies())) throw Error('Session cookie survived reset');
        } else {
          const expression = "(async () => location.pathname === '/user_login' && " +
            "localStorage.getItem('simkedin.userLogin') === null && (await fetch('/api/state')).status === 401)()";
          const {result} = await send('Runtime.evaluate', {expression,awaitPromise:true,returnByValue:true});
          if (result.value !== true) throw Error('Expected cleared credentials and a signed-out user at /user_login');
        }
      } finally { ws.close(); }
    }
    const timeout = setTimeout(() => process.exit(1), 15000);
    check().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => clearTimeout(timeout));
  "#
  let mode := match step with | .expireSession => "expire" | .signedOut => "signedOut"
  discard <| shell "node" #["-e",script,(s.dir/"chrome"/"DevToolsActivePort").toString,s.base,mode]

def runBrowserCases (panel : Checklist) (dir : FilePath) (base : String) (selected : List Test)
    (participants loginOnly : Bool) : IO Unit := do
  let bin := (<- IO.getEnv "BLINDLY4_BIN").getD "../blindly4/.build/release/blindly4"
  let chrome := (<- IO.getEnv "CHROME_BIN").getD "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  let userData := dir / "chrome"
  IO.FS.createDirAll (userData/"Default")
  let prefs := Json.mkObj [("download",Json.mkObj [("default_directory",toJson dir.toString),("prompt_for_download",toJson false)]),
    ("credentials_enable_service",toJson false),("profile",Json.mkObj [("password_manager_enabled",toJson false)])]
  IO.FS.writeFile (userData/"Default"/"Preferences") prefs.compress
  let debugging := if loginOnly then #["--remote-debugging-port=0"] else #[]
  let startUrl := if loginOnly then "about:blank" else base ++ "/feed/"
  discard panel.check
  let browser <- IO.Process.spawn {cmd := chrome, args := debugging ++ #["--user-data-dir=" ++ userData.toString,"--no-first-run","--no-default-browser-check","--disable-sync","--disable-background-networking","--force-renderer-accessibility","--window-size=1350,900",startUrl], stdout := .null, stderr := .null}
  try
    let s : Session := ⟨bin,toString browser.pid,base,dir,panel⟩
    for _ in [:40] do
      discard panel.check
      try
        discard <| (ax "activate").run s
        if !(<- (nativeMatches "AXWebArea" 14).run s).isEmpty then break
      catch _ => pure ()
      IO.sleep 250
    discard <| (ax "activate").run s
    IO.sleep 400
    if participants then
      (loginParticipant .user).run s
      (loginParticipant .simulant).run s
    let mut failures := 0
    for (title, program) in selected do
      beforeAction.run s
      panel.send ["start",title]
      try
        program.run s
        beforeAction.run s
        panel.send ["pass",title]
        IO.println s!"PASS {title}"
        (<- IO.getStdout).flush
      catch e =>
        beforeAction.run s
        panel.send ["fail",title]
        failures := failures + 1
        IO.eprintln s!"FAIL {title}: {e}"
        try
          let outline <- shell bin #["show","--pid",s.pid,"--depth","24"]
          let clues := (outline.splitOn "\n").filter fun l => ["Address and search bar","AXHeading","click to unfollow"].any (fun needle => l.contains needle)
          IO.eprintln (String.intercalate "\n" (clues.take 8))
        catch _ => pure ()
        try (key "escape").run s catch _ => pure ()
    IO.println s!"{selected.length - failures}/{selected.length} passed"
    require (failures == 0) "Journey suite failed"
  finally
    browser.kill
    discard <| browser.wait

def runSelected (panel : Checklist) (selected : List Test) (portal : Bool) (loginOnly := false) : IO Unit := IO.FS.withTempDir fun scratch => do
  discard panel.check
  let dir <- IO.FS.realPath scratch
  if let some base <- IO.getEnv "SIMKEDIN_LOGIN_BASE_URL" then
    require loginOnly "Remote runs support only the dedicated user login case"
    require ((<- IO.getEnv "SIMKEDIN_USER_PASSWORD").any (!·.isEmpty)) "Set SIMKEDIN_USER_PASSWORD for the remote user"
    runBrowserCases panel dir base selected false true
    return
  let root := (<- IO.getEnv "SIMKEDIN_DIR").getD "../../simkedin/SimKedin"
  IO.FS.writeFile (dir / imageName) "<svg xmlns='http://www.w3.org/2000/svg' width='120' height='60'><rect width='120' height='60' fill='teal'/></svg>"
  setClock dir 1925035200  -- 2031-01-01 12:00 UTC
  let portalEnv := #[("SIMKEDIN_PORTAL",some (if portal then "1" else "0")),
    ("SIMKEDIN_ADMIN_PASSWORD",some testPassword),("SIMKEDIN_USER_PASSWORD",some testPassword),
    ("SIMKEDIN_SIMULANT_PASSWORD",some testPassword)]
  -- Cabal's script cache only watches the Haskell file.
  let config <- IO.FS.readFile (FilePath.mk root / "server.toml")
  let configFlag := s!"--ghc-options=-DSIM_CONFIG={hash config}"
  let build <- IO.Process.output {cmd := "cabal", args := #["build",configFlag,"server.hs"], cwd := some root}
  require (build.exitCode == 0) s!"Server build failed {build.stderr}"
  let binary <- IO.Process.output {cmd := "cabal", args := #["list-bin","server.hs"], cwd := some root}
  require (binary.exitCode == 0) s!"Cannot locate server {binary.stderr}"
  let server <- IO.Process.spawn {cmd := binary.stdout.trimAscii.toString, cwd := some root, stdout := .piped, env := portalEnv ++ #[("PORT",some "0"),("SIMKEDIN_DATA_DIR",some dir.toString),("SIMKEDIN_CLOCK_FILE",some (dir / "timeMachine.toml").toString)]}
  try
    let banner <- server.stdout.getLine
    let addr := ((banner.splitOn "http://localhost:").getLast!).splitOn "/" |>.head!
    require (addr.toNat?.isSome) s!"Invalid server startup: {banner}"
    let base := "http://127.0.0.1:" ++ addr
    unless portal do discard <| shell "curl" #["-fsS",base ++ "/api/profile.pdf","-o",(dir/"Resume.pdf").toString]
    runBrowserCases panel dir base selected (portal && !loginOnly) loginOnly
  finally
    server.kill
    discard <| server.wait

def runSuite (cases : List Test) : IO Unit := do
  let filter := (<- IO.getEnv "CASE").getD ""
  let remote := (<- IO.getEnv "SIMKEDIN_LOGIN_BASE_URL").isSome
  let filter := if remote && filter.isEmpty then "auth/" else filter
  let selected := cases.filter fun c => (filter.splitOn ",").any fun part => c.1.contains part
  require (!selected.isEmpty) s!"No case matched {filter}"
  let (loginCases, others) := selected.partition fun c => c.1.startsWith "auth/"
  require (!remote || others.isEmpty) "Set CASE=auth/ for a remote login run"
  let (participants, standard) := others.partition fun c => c.1.startsWith "participants/"
  IO.FS.withTempDir fun dir => do
    let panel <- openChecklist dir remote ((loginCases ++ standard ++ participants).map Prod.fst)
    try
      unless loginCases.isEmpty do runSelected panel loginCases true true
      unless standard.isEmpty do runSelected panel standard false
      unless participants.isEmpty do runSelected panel participants true
    finally
      panel.send ["finish"]

end Sim
