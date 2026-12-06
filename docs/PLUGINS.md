# Plugins — ΣΧΕΔΙΟ για το μέλλον (ΔΕΝ υλοποιείται τώρα)

Στόχος: προαιρετικά εργαλεία από το GitHub που προσθέτουν λειτουργίες στον
Ρυθμό χωρίς να αγγίζουν τον πυρήνα. Σήμερα υπάρχει ΜΟΝΟ το builtin scanner.

## Κανόνες ασφαλείας (αδιαπραγμάτευτοι όταν υλοποιηθούν)

1. **Υπογραφή ή τίποτα.** Κάθε plugin package υπογράφεται με το ΙΔΙΟ keypair
   με τις ενημερώσεις (`scripts/ed25519.py` / `sign_release.py`). Επαλήθευση
   υπογραφής + SHA-256 ΠΡΙΝ από οποιαδήποτε φόρτωση.
2. **Manifest δικαιωμάτων.** Κάθε plugin δηλώνει τι χρειάζεται (π.χ.
   `storage:read`, `camera`, `notifications`). Τίποτα δεν παραχωρείται σιωπηρά·
   ο χρήστης εγκρίνει ρητά ανά δικαίωμα.
3. **Κανένα δίκτυο για plugins** εκτός του allowlisted update host. Ένα plugin
   δεν μπορεί να ανοίξει δική του σύνδεση.
4. **Κανένα replace core αρχείων.** Τα plugins προσθέτουν ΜΟΝΟ tool slots στο
   registry (`src-tauri/src/tools.rs`) και δικά τους assets σε απομονωμένο
   φάκελο. Δεν γράφουν πάνω σε `ui/js/01-core.js` κ.λπ.
5. **Sandbox εκτέλεσης:** plugin UI σε iframe/webview χωρίς πρόσβαση στο κύριο
   DOM· επικοινωνία μόνο μέσω μηνυμάτων με schema. Καθόλου `eval`/`new Function`.
6. **Απεγκατάσταση = διαγραφή φακέλου + καταχώρησης.** Χωρίς leftovers σε state.

## Μορφή package (πρόταση)

```
plugin-<id>/
  plugin.json      { id, version, minAppVersion, permissions[], entry, sha256 }
  plugin.sig       ed25519 over τα canonical bytes του plugin.json
  ui/              html/css/js του plugin
```

## Γιατί όχι τώρα

Κάθε γραμμή plugin-runtime που δεν χρειάζεται σήμερα είναι νέο attack surface
και συντήρηση. Το registry + τα signed-release εργαλεία είναι ήδη στη θέση
τους, ώστε η προσθήκη να είναι μικρό, ελεγχόμενο βήμα όταν έρθει η ώρα.
