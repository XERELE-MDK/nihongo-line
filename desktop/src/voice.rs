//! Plays the recorded voices, one at a time.
use rodio::{Decoder, DeviceSinkBuilder, MixerDeviceSink, Player};
use std::fs::File;
use std::path::PathBuf;

pub struct Voice {
    folder: PathBuf,
    /// Opened at the first voice, so that a PC without sound can still run the app.
    out: Option<MixerDeviceSink>,
    /// The voice being heard. Letting go of it stops it.
    now: Option<Player>,
    /// Name of the last voice asked for, so that the tests can check it. They run without a sound.
    pub last: String,
    silent: bool,
}
impl Voice {
    pub fn new(folder: PathBuf) -> Voice {
        Voice { folder, out: None, now: None, last: String::new(), silent: false }
    }
    /// Reads the recordings but plays nothing.
    pub fn silent(folder: PathBuf) -> Voice {
        Voice { silent: true, ..Voice::new(folder) }
    }
    pub fn open(&self, name: &str) -> Result<Decoder<std::io::BufReader<File>>, String> {
        let file = File::open(self.folder.join(format!("{name}.mp3"))).map_err(|_| "Cette voix manque dans l’application.")?;
        Decoder::try_from(file).map_err(|_| "Cette voix est illisible.".into())
    }
    pub fn play(&mut self, name: &str) -> Result<(), String> {
        self.stop();
        let sound = self.open(name)?;
        self.last = name.into();
        if self.silent {
            return Ok(());
        }
        if self.out.is_none() {
            let mut sink = DeviceSinkBuilder::open_default_sink().map_err(|_| "Aucune sortie audio sur ce PC.")?;
            sink.log_on_drop(false);
            self.out = Some(sink);
        }
        let player = Player::connect_new(self.out.as_ref().expect("just opened").mixer());
        player.append(sound);
        self.now = Some(player);
        Ok(())
    }
    pub fn stop(&mut self) {
        self.now = None;
    }
}
