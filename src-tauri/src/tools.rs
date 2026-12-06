//! Tool registry — the extension point for the tools drawer.
//!
//! Today: one builtin tool (PDF scanner, implemented in ui/js/45-tools-scanner.js).
//! Tomorrow: optional plugins distributed from GitHub. The registry is the
//! single place where a tool declares itself; the drawer renders from it.
//!
//! Plugin rules for the future (docs/PLUGINS.md), NOT implemented yet:
//! - plugin packages are signed with the SAME keypair as updates,
//! - a manifest declares permissions; nothing is granted implicitly,
//! - no network access for plugins beyond the allowlisted update host,
//! - a plugin can never replace core files; it only adds tool slots.

use serde::Serialize;

#[derive(Serialize, Clone)]
pub struct ToolMeta {
    pub id: &'static str,
    pub name: &'static str,
    pub kind: &'static str, // "builtin" | "plugin" (future)
    pub icon: &'static str,
}

const BUILTIN: &[ToolMeta] = &[ToolMeta {
    id: "scan",
    name: "Σάρωση",
    kind: "builtin",
    icon: "scan",
}];

#[tauri::command]
pub fn list_tools() -> Vec<ToolMeta> {
    BUILTIN.to_vec()
}

#[cfg(test)]
mod tests {
    #[test]
    fn scanner_registered() {
        let t = super::list_tools();
        assert_eq!(t.len(), 1);
        assert_eq!(t[0].id, "scan");
    }
}
