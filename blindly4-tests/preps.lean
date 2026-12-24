import Lean
open Lean System

/- Run from blindly4-tests/ on macOS with Chrome, Node.js, Rust and Lean 4.
   git submodule update --init --recursive
   ./blindly4/macos/build.sh
   build=$(mktemp -d) && lean -o "$build/preps.olean" preps.lean && LEAN_PATH="$build" lean --run tests.lean

   Optional overrides: BLINDLY4_BIN, SIMKEDIN_DIR, CHROME_BIN and CASE
   (comma-separated case-name substrings). Each run uses a temporary Chrome
   profile and a fresh g1 server. -/
namespace Sim

structure Session where
  bin : String
  pid : String
  base : String
  dir : FilePath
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
  let o ← IO.Process.output {cmd, args}
  require (o.exitCode == 0) s!"{cmd} {args}: {o.stderr} {o.stdout.take 350}"
  return o.stdout

def ax (cmd : String) (args : Array String := #[]) : Journey Json := do
  let s ← read
  let msg ← shell s.bin (#[cmd, "--pid", s.pid] ++ args)
  IO.ofExcept (Json.parse msg)

def key (k : String) : Journey Unit := do
  discard <| ax "key" #["--key",k]
  IO.sleep 75

def visit (route : String) : Journey Unit := do
  let url := (← read).base ++ route
  key "command+l"
  discard <| ax "paste" #["--text",url]
  key "enter"
  IO.sleep 300

def reload : Journey Unit := do
  key "command+r"
  IO.sleep 350

def field (n : Json) (k : String) := (n.getObjValAs? String k).toOption.getD ""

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
  let s ← read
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
  IO.ofExcept <| Json.parse (← shell "node" #["-e",compact,s.bin,s.pid])

def named (n : Json) (label : String) :=
  ["title","description","value"].any fun k => field n k == label

def locate (description : String) (accept : Json → Bool) : Journey Hit := do
  for _ in [:5] do
    let hits := scan (← tree) "" false accept
    if let some hit := hits[0]? then return hit
    IO.sleep 150
  throw <| IO.userError s!"AX control or evidence missing: {description}"

def see (label : String) : Journey Unit := do
  discard <| locate label (named · label)

def absent (label : String) : Journey Unit := do
  require ((scan (← tree) "" false (named · label)).isEmpty) s!"Unexpected AX evidence: {label}"

def activate (h : Hit) : Journey Unit := do
  discard <| ax "focus" #["--path",h.path]
  key (if field h.node "role" == "AXButton" then "space" else "enter")

def press (label : String) : Journey Unit := do
  activate (← locate label fun n => named n label && ["AXButton","AXLink","AXMenuItem","AXPopUpButton"].contains (field n "role"))

def fill (role label value : String) : Journey Unit := do
  let h ← locate (role ++ " " ++ label) fun n => field n "role" == role && (label.isEmpty || named n label)
  discard <| ax "focus" #["--path",h.path]
  key "command+a"
  discard <| ax "paste" #["--text",value]

def nativeMatches (role : String) (depth : Nat) : Journey (Array Json) := do
  let reply ← ax "find" #["--role",role,"--limit","10","--depth",toString depth]
  return (reply.getObjValAs? (Array Json) "matches").toOption.getD #[]

/-- These web-relative paths come from the captured LinkedIn and SimKedin controls.
    Check both role and name at the exact path before sending the key. -/
inductive Anchor | composer | apply | note | avatar | cover | intro | reaction
def pressAnchor (control : Anchor) : Journey Unit := do
  let (suffix,role,label) := match control with
    | .composer => ("0.5.0.1.0.0.1","AXButton","Start a post")
    | .apply    => ("0.5.1.2.0.7","AXButton","Easy Apply to this job")
    | .note     => ("0.1.2","AXLink","Add a note")
    | .avatar   => ("0.5.0.0.0.0.0.2","AXLink","Profile photo")
    | .cover    => ("0.5.0.0.0.0.0.1.0","AXButton","Edit background image")
    | .intro    => ("0.5.0.0.0.0.0.3","AXLink","Edit intro")
    | .reaction => ("0.5.0.1.0.0.8","AXButton","Reaction button state: no reaction")
  let some web := (← nativeMatches "AXWebArea" 14)[0]? | throw <| IO.userError "Missing browser WebArea"
  let path := field web "path" ++ "." ++ suffix
  let n ← ax "inspect" #["--path",path]
  require (field n "role" == role && named n label) s!"Expected {role} {label} at {path}"
  activate ⟨path,n⟩

def chooseFile (name : String) : Journey Unit := do
  let path := ((← read).dir / name).toString
  for _ in [:30] do
    if !(← nativeMatches "AXSheet" 5).isEmpty then break
    IO.sleep 150
  require (!(← nativeMatches "AXSheet" 5).isEmpty) "File picker did not appear"
  key "command+shift+g"
  for _ in [:25] do
    if field (← ax "focused") "role" == "AXTextField" then break
    IO.sleep 100
  require (field (← ax "focused") "role" == "AXTextField") "Go to Folder field did not receive focus"
  key "command+a"
  discard <| ax "paste" #["--text",path]
  IO.sleep 350
  key "enter"
  IO.sleep 450
  let sheet := (← nativeMatches "AXSheet" 5)[0]?
  if let some dialog := sheet then
    let reply ← ax "find" #["--title","Open","--role","AXButton","--depth","10","--limit","30"]
    let buttons := (reply.getObjValAs? (Array Json) "matches").toOption.getD #[]
    let some button := buttons.find? (fun b => named b "Open" && (field b "path").startsWith (field dialog "path" ++ ".")) | throw <| IO.userError "File picker Open button missing"
    discard <| ax "press" #["--path",field button "path"]
  for _ in [:25] do
    if (← nativeMatches "AXSheet" 5).isEmpty then return
    IO.sleep 100
  throw <| IO.userError s!"File picker did not accept {name}"

def checkedProfilePDF : Journey Unit := do
  let file := (← read).dir / "Profile.pdf"
  for _ in [:24] do
    if ← file.pathExists then
      let bytes ← IO.FS.readBinFile file
      require (bytes.extract 0 5 == "%PDF-".toUTF8 && bytes.size > 300) "Invalid profile PDF"
      return
    IO.sleep 150
  throw <| IO.userError "Chrome did not download Profile.pdf"

/-- Profile image bytes are decorative and have no AX description. Pair a visible
    reloaded profile control with an independent persisted-file content check. -/
def imageStored (kind : String) : Journey Unit := do
  let s ← read
  let state ← IO.ofExcept <| Json.parse (← IO.FS.readFile (s.dir / "state.json"))
  let img := (((state.getObjValD "profile").getObjValD "images").getObjValD kind)
  let expected ← shell "base64" #["-i",(s.dir / imageName).toString]
  require (field img "name" == imageName && field img "data" == "data:image/svg+xml;base64," ++ expected.trimAscii.toString) s!"Wrong {kind} file"

def oneSecondBeforeDue : Journey Unit := do
  IO.FS.writeFile ((← read).dir / "before") "1"

def advanceToDue : Journey Unit := do
  IO.FS.writeFile ((← read).dir / "due") "1"

def assertRoute (route : String) : Journey Unit := do
  key "command+l"
  try
    let url := field (← ax "focused") "value"
    let expected := (← read).base ++ route
    require (url == expected || "http://" ++ url == expected) s!"Expected {expected}, reached {url}"
  finally key "escape"

/-- Select the action in the smallest AX group containing the specified evidence. -/
def pressInRow (marker label : String) : Journey Unit := do
  let roleIs (n : Json) := field n "role" == "AXButton" || field n "role" == "AXLink"
  let h ← locate marker (named · marker)
  let root ← tree
  let mut parts := h.path.splitOn "."
  while !parts.isEmpty do
    let mut n := root
    for part in parts do
      let children := (n.getObjValAs? (Array Json) "children").toOption.getD #[]
      n := children[part.toNat!]?.getD Json.null
    let hits := scan n (String.intercalate "." parts) true fun x => roleIs x && named x label
    if hits.size == 1 then return ← activate hits[0]!
    parts := parts.dropLast
  throw <| IO.userError s!"Missing row action {label} for {marker}"

def markedProfile (about : String) : Journey Bool := do
  let h ← locate about (named · about)
  return ["title","value","description"].any fun k => (field h.node k).contains "<prompt>"

def assertAttached (text : String) : Journey Unit := do
  let s ← read
  let state ← IO.ofExcept <| Json.parse (← IO.FS.readFile (s.dir / "state.json"))
  let rows := ["posts","scheduled"].flatMap fun k => ((state.getObjValAs? (Array Json) k).toOption.getD #[]).toList
  let some p := rows.find? (fun p => field p "text" == text) | throw <| IO.userError "Missing publication"
  let expected ← shell "base64" #["-i",(s.dir / imageName).toString]
  require (field (p.getObjValD "image") "data" == "data:image/svg+xml;base64," ++ expected.trimAscii.toString) "Incorrect post attachment"

def runSuite (cases : List Test) : IO Unit := IO.FS.withTempDir fun scratch => do
  let dir ← IO.FS.realPath scratch
  let bin := (← IO.getEnv "BLINDLY4_BIN").getD "./blindly4/.build/release/blindly4"
  let root := (← IO.getEnv "SIMKEDIN_DIR").getD "../simapp/SimKedin"
  let chrome := (← IO.getEnv "CHROME_BIN").getD "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  let filter := (← IO.getEnv "CASE").getD ""
  let selected := cases.filter fun c => (filter.splitOn ",").any fun part => c.1.contains part
  require (!selected.isEmpty) s!"No case matched {filter}"
  IO.FS.writeFile (dir / imageName) "<svg xmlns='http://www.w3.org/2000/svg' width='120' height='60'><rect width='120' height='60' fill='teal'/></svg>"
  -- Only the disposable server sees this clock. Browsing crosses the due date by reloading.
  IO.FS.writeFile (dir / "clock.cjs") r#"
    const {existsSync} = require('node:fs');
    const flag = name => existsSync(process.env.SIMKEDIN_DATA_DIR + '/' + name);
    const RealDate = Date;
    global.Date = class extends RealDate {
      static now() {
        if (flag('due')) return RealDate.parse('2031-01-03T09:00:00Z');
        if (flag('before')) return RealDate.parse('2031-01-03T08:59:59Z');
        return RealDate.parse('2031-01-01T12:00:00Z');
      }
      constructor(...args) { super(...(args.length ? args : [global.Date.now()])); }
    };
  "#
  let server ← IO.Process.spawn {cmd := "node", args := #["--require",(dir/"clock.cjs").toString,"server.js"], cwd := some root, stdout := .piped, env := #[("PORT",some "0"),("SIMKEDIN_DATA_DIR",some dir.toString),("SIMKEDIN_SEED",some "g1")]}
  try
    let banner ← server.stdout.getLine
    let addr := ((banner.splitOn "http://localhost:").getLast!).splitOn "/" |>.head!
    require (addr.toNat?.isSome) s!"Invalid server startup: {banner}"
    let base := "http://127.0.0.1:" ++ addr
    discard <| shell "curl" #["-fsS",base ++ "/api/profile.pdf","-o",(dir/"Resume.pdf").toString]
    let userData := dir / "chrome"
    IO.FS.createDirAll (userData/"Default")
    let prefs := Json.mkObj [("download",Json.mkObj [("default_directory",toJson dir.toString),("prompt_for_download",toJson false)])]
    IO.FS.writeFile (userData/"Default"/"Preferences") prefs.compress
    let browser ← IO.Process.spawn {cmd := chrome, args := #["--user-data-dir=" ++ userData.toString,"--no-first-run","--no-default-browser-check","--disable-sync","--disable-background-networking","--force-renderer-accessibility","--window-size=1350,900",base ++ "/feed/"], stdout := .null, stderr := .null}
    try
      let s : Session := ⟨bin,toString browser.pid,base,dir⟩
      for _ in [:40] do
        try
          discard <| (ax "activate").run s
          break
        catch _ => IO.sleep 500
      discard <| (ax "activate").run s
      let mut failures := 0
      for (title, program) in selected do
        try
          program.run s
          IO.println s!"PASS {title}"
          (← IO.getStdout).flush
        catch e =>
          failures := failures + 1
          IO.eprintln s!"FAIL {title}: {e}"
          try
            let outline ← shell bin #["show","--pid",s.pid,"--depth","24"]
            let clues := (outline.splitOn "\n").filter fun l => ["Address and search bar","AXHeading","click to unfollow"].any (fun needle => l.contains needle)
            IO.eprintln (String.intercalate "\n" (clues.take 8))
          catch _ => pure ()
          try (key "escape").run s catch _ => pure ()
      IO.println s!"{selected.length - failures}/{selected.length} passed"
      require (failures == 0) "Journey suite failed"
    finally
      browser.kill
      discard <| browser.wait
  finally
    server.kill
    discard <| server.wait

end Sim
