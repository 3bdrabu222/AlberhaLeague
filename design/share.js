/* Turns design/share.html into public/share.jpg, the picture shown with shared links. Needs Chrome. */
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const sharp = require('sharp');

const chrome = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'share-'));
const shot = path.join(dir, 'shot.png');
execFileSync(chrome, ['--headless=new', `--user-data-dir=${path.join(dir, 'profile')}`, '--hide-scrollbars', '--force-device-scale-factor=2', '--window-size=1200,800', '--virtual-time-budget=8000', `--screenshot=${shot}`, pathToFileURL(path.join(__dirname, 'share.html')).href], { stdio: 'ignore', timeout: 60000 });
// WhatsApp may ignore pictures over about 300 kB.
sharp(shot).extract({ left: 0, top: 0, width: 2400, height: 1260 }).resize(1200, 630).jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(__dirname, '../public/share.jpg'))
  .then((i) => console.log(`public/share.jpg ${i.width}x${i.height}, ${Math.round(i.size / 1024)} kB`));
