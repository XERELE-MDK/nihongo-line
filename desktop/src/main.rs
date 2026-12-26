use nihongo_desktop::{app, voice::Voice, App};
use slint::ComponentHandle;
use std::env;
use std::path::PathBuf;

/// Lessons and voices are read where the web page keeps them. The answers go to a folder of their own.
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let public = env::var_os("NIHONGO_PUBLIC").map_or_else(|| PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../public"), PathBuf::from);
    let data = match env::var_os("NIHONGO_HOME") {
        Some(d) => PathBuf::from(d),
        None => env::var_os("XDG_DATA_HOME")
            .filter(|d| !d.is_empty())
            .map(PathBuf::from)
            .or_else(|| env::var_os("HOME").map(|h| PathBuf::from(h).join(".local/share")))
            .ok_or("HOME n’est pas défini.")?
            .join("nihongo-line/desktop"),
    };
    let ui = App::new()?;
    app::start(&ui, Voice::new(public.join("audio")), &public, &data)?;
    ui.run()?;
    Ok(())
}
