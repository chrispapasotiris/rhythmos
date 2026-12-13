# Ρυθμός

Προσωπικός ρυθμός χρόνου, μελέτης και ξεκούρασης — τοπική εφαρμογή για **Android, Linux και Windows**.
Χρονοδιαχείριση για φοιτητές: όρια, στόχοι, pomodoro, πρόγραμμα, ύπνος, στατιστικά, σαρωτής PDF και ήχοι εστίασης.
**Όλα τα δεδομένα μένουν στη συσκευή.** Καθόλου accounts, καθόλου cloud, καθόλου telemetry.

Έκδοση: **3.0.37** · Άδεια: **PolyForm Noncommercial 1.0.0** · Εικονίδιο: petrol ρολόι με coral δείκτη (γεωμετρία τύπου Google Clock / Proton· adaptive Android + legacy).

## Χαρακτηριστικά

- **Ημέρα:** timeline, budget χρόνου, προειδοποιήσεις βαριάς ημέρας, έξυπνες προτάσεις, κλείσιμο ημέρας, σημειώσεις, ύπνος + αξιολόγηση, serif συμμόρφωσης. Pomodoro και Γρήγορη έναρξη ενσωματωμένα.
- **Δραστηριότητες:** σταθερές/μηνιαίες, μαθήματα & εξεταστική με εμβόλιμες, υπενθυμίσεις, χρώματα, μαζικές καταγραφές, αναζήτηση/φίλτρα/ταξινόμηση, προβολή κάρτας ή λίστας.
- **Πρόγραμμα:** εβδομαδιαίο πλάνο drag & drop, slots με αναβολή/υπέρβαση, μηνιαίο πλάνο, έλεγχος σύγκρουσης με ύπνο, «Επόμενη θέση» στην κορυφή του προγράμματος.
- **Pomodoro:** ρυθμιζόμενοι κύκλοι (focus / διάλειμμα / μεγάλο), focus overlay, αυτόματη καταγραφή.
- **Ανάλυση:** στατιστικά 4 εβδομάδων, plan-vs-actual, εφικτότητα, εξαγωγή CSV.
- **Ήχοι:** κατηγορίες, built-in κομμάτια (τοποθετούνται χειροκίνητα), συνθετικές βροχή/θάλασσα, εισαγωγή από τη συσκευή. Κουμπί νότας στην κεφαλίδα· χωρίς αυτόματο playback.
- **Άδειες Android:** κάμερα μόνο μετά από ρητή συγκατάθεση μέσα στην εφαρμογή· το OS prompt ζητείται μία φορά, με οδηγίες προς τις Ρυθμίσεις αν αρνηθεί.
- **Σαρωτής PDF:** κάμερα → προοπτική διόρθωση (άκαμπτο πλαίσιο + ελεύθερες 4 γωνίες) → φίλτρα/ενίσχυση (αναστρέψιμη) → PDF, τοπικά. Γενικός viewer & editor PDF ξεχωριστά.
- **Συγχρονισμός LAN:** host = QR + κωδικός 8 χαρακτήρων· client = κάμερα ή χειροκίνητος κωδικός + κουμπί συγχρονισμού. Κρυπτογράφηση AES-256-GCM, PBKDF2 150k, single-use token, μόνο RFC1918 διευθύνσεις, merge newest-wins με tombstones. Καμία έξοδος στο internet.
- **Ενημερώσεις:** μόνο GitHub Releases, μόνο με ρητή προσωρινή άδεια ανά ενέργεια (έλεγχος / εγκατάσταση) που κόβεται αμέσως μετά. Επαλήθευση ed25519 + SHA-256 πριν την εγκατάσταση, anti-downgrade, atomic replace + rollback. Σταθερό πλαίσιο δεξιά κάτω από το κουμπί λήψης, minimize σε pill προόδου, σφάλματα μόνο ως toast.
- **Desktop shell:** 5 πλαίσια (δραστηριότητες πάνω-αριστερά, πρόγραμμα κάτω-αριστερά, ημέρα κέντρο, ανάλυση πάνω-δεξιά, ρυθμίσεις κάτω-δεξιά) με drag αναδιάταξης· εναλλαγή desktop/κινητό ζωντανά, χωρίς reload· το toggle κρύβεται κάτω από κάθε overlay.
- **Εμφάνιση:** 7 θέματα (φωτεινό, χαρτί, φύση, πεταλούδες, νυχτερινό, σούρουπο, σκοτεινό), compact mode, κλίμακα UI. Προσβασιμότητα: safe-area insets για κάμερες εντός οθόνης (punch-hole) και εκτός, reduced-motion, focus rings όπου χρειάζονται.

## Intranet bridge (v2)

Όταν είναι εγκατεστημένο το **Intranet** (`app.intranet.mobile`, ίδια υπογραφή APK), ο ρυθμός εμφανίζει ενότητα «Intranet» στους Ήχους και προτάσεις βίντεο μετά τον κύκλο Pomodoro. Η πρόσβαση γίνεται μέσω signature-level ContentProvider `content://app.intranet.mobile.bridge` (handshake → bridge:2). **Τα δεδομένα μένουν στο Intranet**: δανεικά read-only `streamUri`/`artUri` για αναπαραγωγή μέσα στον ρυθμό, χωρίς αντίγραφα, χωρίς disk cache, χωρίς εγγραφή metadata στη δική μας βάση, χωρίς δίκτυο. Μόνο η επιλογή χρήστη (source+id) αποθηκεύεται τοπικά. `report` ενημερώνει seen/lastPlayed μόνο στο Intranet· `endSession` ανακαλεί τα grants. Provider absent → η ενότητα κρύβεται· SecurityException → μήνυμα «ίδια υπογραφή απαιτείται»· κενό φίλτρο → «άδειο φίλτρο».

## Ασφάλεια & ιδιωτικότητα

- Backups: φραγμός ενός αντιγράφου ανά ώρα + διατήρηση 24 ωριαίων / 7 ημερήσιων σημείων ανάκτησης.
- Τοπικό core χωρίς login· καμία κλήση δικτύου εκτός από έλεγχο/λήψη ενημέρωσης (GitHub allowlist, TLS, pinned manifest key) και το LAN sync (μόνο τοπικά, peer untrusted → validation στη Rust).
- Fail-closed updater: χωρίς συγκατάθεση καμία κλήση· χωρίς έγκυρη υπογραφή καμία εγκατάσταση· caps μεγεθών/timeouts, anti-downgrade, rollback με επαληθευμένο state backup.
- Τα κλειδιά υπογραφής ζουν **μόνο** ως secrets του ιδιωτικού repo CI· ποτέ στο binary, ποτέ στο repo.
- LAN sync: envelope `RHYTHMOSLINK1`, token μίας χρήσης, expiry ≤ 605 s, src-IP binding, απορρίψεις μη τοπικών peers.
- Public artifacts: gitleaks full-history, license check, CycloneDX SBOM, signed SHA256SUMS, pinned action SHAs.

## Εγκατάσταση

Στο Android η in-app εγκατάσταση είναι χειροκίνητη (το επαληθευμένο APK μένει staged· το ανοίγεις και επιβεβαιώνεις στον system installer) — επίτηδες fail-closed μέχρι να επαληθευτεί σε πραγματική συσκευή.

Κατέβασε από τα **Releases** (δημόσιο repo `chrispapasotiris/rhythmos` — ίδιο περιεχόμενο mirror-άρεται στο ιδιωτικό):

- **Android:** `app-*.apk` → εγκατάσταση από άγνωστες πηγές (υπογεγραμμένο με release keystore, όχι debug).
- **Linux:** `*.deb` → `sudo dpkg -i rhythmos_*.deb` (ή διπλό κλικ· απαιτείται pkexec για το install helper, με manual fallback).
- **Windows:** `*.exe` (NSIS) → next-next-finish.

Επαλήθευση προαιρετικά: `sha256sum -c SHA256SUMS` και έλεγχος υπογραφής manifest με το pinned public key (`src-tauri/keys/updater.pub`).

## Ενημερώσεις μέσα από την εφαρμογή

Κουμπί λήψης στην κεφαλίδα → «Έλεγχος τώρα (προσωρινή άδεια)» → αν υπάρχει νεότερη έκδοση: «Εγκατάσταση ενημέρωσης (προσωρινή άδεια)». Η άδεια internet ανοίγει μόνο για τη διάρκεια της κλήσης και κόβεται αμέσως μετά — και σε αποτυχία. Όσο δεν υπάρχει δημοσιευμένο release, ο έλεγχος απαντά «Είσαι ενημερωμένος».

## Ανάπτυξη

Απαιτήσεις: Rust stable + Tauri CLI v2, Node ≥ 20, (για Android) JDK 17 + Android SDK/NDK.

```bash
cargo tauri dev          # τοπική ανάπτυξη
node tests/ui/run.mjs    # static/UI tests (τρέχουν πραγματικά, όχι placeholders)
cargo tauri android build --apk
```

CI (`.github/workflows/release.yml`, tag `v*` **μόνο στο ιδιωτικό repo**): 4 jobs —
`build-desktop (deb)`, `build-desktop (nsis)`, `build-android`, `sign-publish`.
Το `sign-publish` υπογράφει manifests + SHA256SUMS, εκδίδει SBOM, mirror-άρει στο ιδιωτικό και δημοσιεύει στο δημόσιο (ο updater διαβάζει μόνο το δημόσιο). GitHub attestations τρέχουν μόνο σε public repos (όριο πλατφόρμας)· στο ιδιωτικό η provenance καλύπτεται από υπογραφές + SBOM + pinned SHAs + run log.

Secrets (μόνο ιδιωτικό repo): `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `RHYTHMOS_SIGN_SEED`, `PUBLIC_RELEASE_TOKEN`.

## Δομή

- `ui/` — webview (HTML/CSS/JS, vendored βιβλιοθήκες, χωρίς CDN).
- `src-tauri/` — Rust core: storage, import guard, updater, sync, tools· icons (petrol adaptive set).
- `scripts/` — signing, SBOM, keygen/verify, pin-actions, post-publish check, εικονογράφηση.
- `tests/ui/` — εκτελέσιμα static tests.
- `docs/` — threat model & λειτουργικές σημειώσεις.

## Άδεια

PolyForm Noncommercial License 1.0.0 — © Ρυθμός contributors.
Εμπορική χρήση απαιτεί ξεχωριστή άδεια.

## Companion ευεξίας — standalone στον υπολογιστή (χωρίς Ρυθμό)

Αν ο Ρυθμός τρέχει **μόνο στο κινητό**, η διεπαφή ευεξίας και η κάμερα ανοίγουν στον
υπολογιστή μέσω του companion — δεν χρειάζεται εγκατάσταση/εκτέλεση του Ρυθμού εκεί:

```bash
python3 companion/rhythmos-wellness-host.py          # θύρα 43210 προεπιλογή
```

Τυπώνει κωδικό 8 χαρακτήρων και **μένει headless** — καμία διεπαφή/κάμερα μέχρι να
πατήσεις το μάτι στο κινητό (`open-ui`) ή να ανοίξεις μόνος σου το URL (η κάμερα
ζητά άδεια από τον browser). Στο κινητό: γρανάζι → Ευεξία → **μάτι** → «Σύνδεση & άνοιγμα».
Το μάτι στέλνει `open-ui` μέσω LAN· ο companion ανοίγει τη διεπαφή/κάμερα στον υπολογιστή.
Ίδιο συμβόλαιο με το ενσωματωμένο hub (`wellness.rs`): UDP 43212 discovery,
`/wellness/state`, `/wellness/cmd`, RFC1918 + κωδικός + rate-limit. Τα καρέ μένουν στον
υπολογιστή· το κινητό βλέπει μόνο αριθμούς/γεγονότα.

Δεύτερη περίπτωση: Ρυθμός **μόνο στον υπολογιστή** → το μάτι ανοίγει τον τοπικό χώρο
ευεξίας με άδεια κάμερας. Και στις δύο περιπτώσεις: **Αυστηρές ειδοποιήσεις** (ήχος +
ειδοποίηση σε κάθε συμβάν στάσης/ματιών) ή **ανασκόπηση στο τέλος κάθε συνεδρίας** με
στατιστικά και πρόταση βελτίωσης.

## Ενημέρωση Android: εγκατάσταση + αυτόματη επανεκκίνηση

Ο installer του συστήματος επιβεβαιώνει την εγκατάσταση· ο manifest receiver
`MY_PACKAGE_REPLACED` (`UpdateRelaunchReceiver`) ανοίγει μόνος του τον Ρυθμό στη νέα
έκδοση μόλις ολοκληρωθεί το replace. Η εφαρμογή μένει ζωντανή κατά το handoff και
ελέγχει την εγκατεστημένη έκδοση (`package_version`). minSdk καρφιτσώνεται στο 24 στο
post-init ώστε το APK να μένει εγκαταστάσιμο (αποφυγή «δεν είναι συμβατό με την τρέχουσα
έκδοση Android»).

## Δανεικά ρεύματα Intranet: `rhmedia://` αντί `content://`

Το WebView δεν ανοίγει απευθείας `content://` URIs άλλης εφαρμογής (τα OEM WebView τα
στέλνουν σε system resolver/intent fallback και η εφαρμογή πετιέται έξω). Το πρωτόκολλο
`rhmedia://stream/<id>` / `rhmedia://art/<id>` διαβάζει range chunks μέσω
`ContentResolver.openFileDescriptor` — τα bytes περνούν μόνο από μνήμη, χωρίς αντίγραφα.
