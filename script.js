qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; // Tamil text support

const $ = id => document.getElementById(id);
let tab = 'Text';
let current = null;

// Fields for each tab: [id, label, type]
const TABS = {
  URL: [
    ['url', 'Enter URL', 'url']
  ],
  Text: [
    ['text', 'Enter Text', 'textarea']
  ],
  UPI: [
    ['pa', 'UPI ID (example: name@bank)', 'text'],
    ['pn', 'Payee Name', 'text'],
    ['am', 'Amount (optional)', 'number'],
    ['tn', 'Note (optional)', 'text']
  ],
  WiFi: [
    ['ssid', 'Network Name (SSID)', 'text'],
    ['pass', 'Password', 'password'],
    ['enc', 'Security', 'select']
  ],
  Contact: [
    ['name', 'Full Name', 'text'],
    ['phone', 'Phone Number', 'tel'],
    ['mail', 'Email (optional)', 'email'],
    ['org', 'Company (optional)', 'text']
  ],
  SMS: [
    ['num', 'Phone Number', 'tel'],
    ['body', 'Message', 'textarea']
  ]
};

// Error message above the Generate button
const errorBox = document.createElement('p');
errorBox.style.cssText = 'color:#dc2626;font-size:14px;margin-bottom:10px';
$('generate').before(errorBox);

function showTab(name) {
  tab = name;
  errorBox.textContent = '';

  [...$('tabs').children].forEach(b => {
    b.classList.toggle('active', b.textContent === name);
  });

  $('fields').innerHTML = TABS[name].map(([id, label, type]) => {
    let input = `<input type="${type}" id="${id}">`;
    if (type === 'textarea') {
      input = `<textarea id="${id}"></textarea>`;
    }
    if (type === 'select') {
      input = `
        <select id="${id}">
          <option value="WPA">WPA/WPA2</option>
          <option value="WEP">WEP</option>
          <option value="nopass">No password</option>
        </select>`;
    }
    return `<label for="${id}">${label}</label>${input}`;
  }).join('');
}

// Check for wrong input
function validate() {
  const val = id => $(id).value.trim();
  const phoneOk = n => /^\+?\d{10,15}$/.test(n.replace(/[\s-]/g, ''));
  const mailOk = m => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m);
  const urlOk = u => /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(:\d+)?([\/?#]\S*)?$/i.test(u);

  switch (tab) {
    case 'URL':
      if (!val('url')) return 'Please enter a URL';
      if (!urlOk(val('url'))) return 'Invalid URL (example: https://google.com)';
      break;
    case 'Text':
      if (!val('text')) return 'Please enter some text';
      break;
    case 'UPI':
      if (!val('pa')) return 'Please enter UPI ID';
      if (!/^[\w.-]{2,}@[a-z][a-z0-9.-]+$/i.test(val('pa'))) return 'Invalid UPI ID (example: name@bank)';
      if (!val('pn')) return 'Please enter the payee name';
      if ($('am').validity.badInput || (val('am') && !(Number(val('am')) > 0))) {
        return 'Amount must be a number above 0';
      }
      break;
    case 'WiFi':
      if (!val('ssid')) return 'Please enter the network name';
      if (val('enc') === 'WPA' && val('pass').length < 8) return 'Password must be at least 8 characters';
      if (val('enc') === 'WEP' && !val('pass')) return 'Please enter the password';
      break;
    case 'Contact':
      if (!val('name')) return 'Please enter the name';
      if (!phoneOk(val('phone'))) return 'Invalid phone number (10 to 15 digits)';
      if (val('mail') && !mailOk(val('mail'))) return 'Invalid email address';
      break;
    case 'SMS':
      if (!val('num')) return 'Please enter phone number';
      if (!phoneOk(val('num'))) return 'Invalid phone number (10 to 15 digits)';
      if (!val('body')) return 'Please enter a message';
      break;
  }
  return '';
}

// Make the QR data for the selected tab
function buildData() {
  const v = {};
  TABS[tab].forEach(([id]) => v[id] = $(id).value.trim());
  const esc = s => s.replace(/([\\;,:"])/g, '\\$1');

  switch (tab) {
    case 'URL':
      return v.url;
    case 'Text':
      return v.text;
    case 'UPI': {
      const pa = encodeURIComponent(v.pa).replace('%40', '@');
      let link = `upi://pay?pa=${pa}&pn=${encodeURIComponent(v.pn)}&cu=INR`;
      if (v.am) link += `&am=${v.am}`;
      if (v.tn) link += `&tn=${encodeURIComponent(v.tn)}`;
      return link;
    }
    case 'WiFi':
      return `WIFI:T:${v.enc};S:${esc(v.ssid)};P:${esc(v.pass)};;`;
    case 'Contact':
      return `BEGIN:VCARD\nVERSION:3.0\nN:${v.name}\nFN:${v.name}\nTEL:${v.phone}\nEMAIL:${v.mail}\nORG:${v.org}\nEND:VCARD`;
    case 'SMS':
      return `SMSTO:${v.num}:${v.body}`;
  }
}

function draw(data) {
  const qr = qrcode(0, $('level').value);
  qr.addData(data);
  qr.make();

  const count = qr.getModuleCount();
  const total = count + 8; // white margin
  const size = Number($('size').value);
  const cell = size / total;
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');

  canvas.width = canvas.height = size;
  canvas.style.width = `${30 + (size - 128) / 896 * 70}%`; // preview size
  ctx.fillStyle = $('bg').value;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = $('fg').value;

  let path = '';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!qr.isDark(r, c)) continue;
      const x = Math.floor((c + 4) * cell);
      const y = Math.floor((r + 4) * cell);
      ctx.fillRect(x, y, Math.ceil((c + 5) * cell) - x, Math.ceil((r + 5) * cell) - y);
      path += `M${c + 4} ${r + 4}h1v1h-1z`;
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">
    <rect width="100%" height="100%" fill="${$('bg').value}"/>
    <path d="${path}" fill="${$('fg').value}"/>
  </svg>`;

  current = { data, svg };
}

function clearQR() {
  current = null;
  $('canvas').getContext('2d').clearRect(0, 0, $('canvas').width, $('canvas').height);
}

function generate() {
  errorBox.textContent = validate();
  if (errorBox.textContent) return clearQR();

  const data = buildData();
  try {
    draw(data);
  } catch (e) {
    clearQR();
    errorBox.textContent = 'Text is too long for a QR code';
    return;
  }
  saveHistory(data);
}

// History
function getHistory() {
  try {
    return JSON.parse(localStorage.getItem('qrHistory')) || [];
  } catch (e) {
    return [];
  }
}

function saveHistory(data) {
  const list = [data, ...getHistory().filter(d => d !== data)].slice(0, 10);
  try {
    localStorage.setItem('qrHistory', JSON.stringify(list));
  } catch (e) {}
  renderHistory();
}

function renderHistory() {
  $('history').innerHTML = '';
  getHistory().forEach(d => {
    const li = document.createElement('li');
    li.textContent = d;
    li.onclick = () => draw(d);
    $('history').appendChild(li);
  });
}

// Download and copy
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

$('png').onclick = () => {
  if (!current) return;
  $('canvas').toBlob(blob => download(blob, 'qrcode.png'));
};

$('svg').onclick = () => {
  if (!current) return;
  download(new Blob([current.svg], { type: 'image/svg+xml' }), 'qrcode.svg');
};

$('copy').onclick = () => {
  if (!current) return;
  $('canvas').toBlob(async blob => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      $('msg').textContent = 'Copied!';
    } catch (e) {
      $('msg').textContent = 'Copy not supported here. Please download PNG';
    }
  });
};

// Tabs
Object.keys(TABS).forEach(name => {
  const button = document.createElement('button');
  button.textContent = name;
  button.onclick = () => showTab(name);
  $('tabs').appendChild(button);
});

// Themes
const THEMES = [
  ['Classic', '#000000', '#ffffff'],
  ['Purple', '#6b21a8', '#faf5ff'],
  ['Blue', '#1e3a8a', '#eff6ff'],
  ['Green', '#14532d', '#f0fdf4']
];

const refresh = () => {
  if (current) draw(current.data);
};

THEMES.forEach(([name, fg, bg]) => {
  const button = document.createElement('button');
  button.className = 'soft';
  button.textContent = name;
  button.onclick = () => {
    $('fg').value = $('fgText').value = fg;
    $('bg').value = $('bgText').value = bg;
    refresh();
  };
  $('themes').appendChild(button);
});

// Settings
['fg', 'bg'].forEach(id => {
  $(id).oninput = () => {
    $(id + 'Text').value = $(id).value;
    refresh();
  };
  $(id + 'Text').onchange = () => {
    if (/^#[0-9a-f]{6}$/i.test($(id + 'Text').value)) {
      $(id).value = $(id + 'Text').value;
      refresh();
    } else {
      $(id + 'Text').value = $(id).value;
    }
  };
});

$('size').oninput = () => {
  $('sizeVal').textContent = `${$('size').value} × ${$('size').value} px`;
  refresh();
};
$('level').onchange = refresh;
$('generate').onclick = generate;

$('themeBtn').onclick = () => {
  $('themes').hidden = !$('themes').hidden;
  $('themeBtn').textContent = $('themes').hidden ? 'Show Themes' : 'Hide Themes';
};
$('histBtn').onclick = () => {
  $('history').hidden = !$('history').hidden;
  $('histBtn').textContent = $('history').hidden ? '◷ Show History' : '◷ Hide History';
};

// Start
showTab('Text');
renderHistory();

// ===== Neat history with time + delete =====
function saveHistory(data) {
  const time = new Date().toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true
  });
  const old = getHistory().filter(item => (item.data || item) !== data);
  const list = [{ data, time }, ...old].slice(0, 10);
  try {
    localStorage.setItem('qrHistory', JSON.stringify(list));
  } catch (e) {}
  renderHistory();
}

function describe(data) {
  if (data.startsWith('upi://')) {
    const p = new URLSearchParams(data.split('?')[1]);
    const amount = p.get('am') ? ' - ₹' + p.get('am') : '';
    return ['UPI', `${p.get('pn')} (${p.get('pa')})${amount}`];
  }
  if (data.startsWith('WIFI:')) {
    const name = data.match(/;S:((?:\\.|[^;])*)/);
    return ['WiFi', name ? name[1].replace(/\\(.)/g, '$1') : ''];
  }
  if (data.startsWith('SMSTO:')) {
    const parts = data.split(':');
    return ['SMS', `${parts[1]} - ${parts.slice(2).join(':')}`];
  }
  if (data.startsWith('BEGIN:VCARD')) {
    const name = data.match(/FN:(.*)/);
    const phone = data.match(/TEL:(.*)/);
    return ['Contact', `${name ? name[1] : ''} - ${phone ? phone[1] : ''}`];
  }
  if (/^(https?:\/\/|www\.)/i.test(data)) return ['URL', data];
  return ['Text', data];
}

function renderHistory() {
  const box = $('history');
  const list = getHistory();
  box.innerHTML = '';

  if (!list.length) {
    box.innerHTML = '<li>No history</li>';
    return;
  }

  list.forEach(item => {
    const data = item.data || item;
    const [type, details] = describe(data);
    const li = document.createElement('li');
    const title = document.createElement('b');
    const text = document.createElement('div');
    const time = document.createElement('small');
    title.textContent = type;
    text.textContent = details;
    time.textContent = item.time || 'Time not saved';
    time.style.color = '#7c6f99';
    li.append(title, text, time);
    li.onclick = () => draw(data);
    box.appendChild(li);
  });

  const button = document.createElement('button');
  button.textContent = 'Delete History';
  button.className = 'soft';
  button.style.cssText = 'width:100%;margin-top:10px;color:#dc2626';
  button.onclick = () => {
    if (!confirm('Delete all history?')) return;
    try {
      localStorage.removeItem('qrHistory');
    } catch (e) {}
    renderHistory();
  };
  box.appendChild(button);
}

renderHistory();