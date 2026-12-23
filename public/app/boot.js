/* the panels draw their numbers once the font is ready */
self.PPFont = { ready: Promise.all([document.fonts.load('500 60px Onest', '$1'), document.fonts.load('500 14px Onest', 'Ц')]) };
