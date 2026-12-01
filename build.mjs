// Dream Boost Camp 안내 페이지 빌드
// src/index.src.html 의 <!--SECRET--> ~ <!--/SECRET--> 사이를 비밀번호로 암호화해서 index.html 을 만듭니다.
//
// 사용법:  node build.mjs            (.password 파일의 6자리 숫자 사용)
//          node build.mjs 123456     (비밀번호를 직접 지정)
//
// 비밀번호를 바꾸면 반드시 다시 빌드해서 index.html 을 새로 올려야 합니다.
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes, pbkdf2Sync, createCipheriv } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const pin = (process.argv[2] || readFileSync(join(here, '.password'), 'utf8')).trim();
if (!/^\d{6}$/.test(pin)) {
  console.error('비밀번호는 6자리 숫자여야 합니다.');
  process.exit(1);
}

const src = readFileSync(join(here, 'src/index.src.html'), 'utf8');
const m = src.match(/<!--SECRET-->([\s\S]*?)<!--\/SECRET-->/);
if (!m) { console.error('SECRET 표시를 찾지 못했습니다.'); process.exit(1); }

const ITER = 250000;
const salt = randomBytes(16);
const iv = randomBytes(12);
const key = pbkdf2Sync(pin, salt, ITER, 32, 'sha256');
const cipher = createCipheriv('aes-256-gcm', key, iv);
const data = Buffer.concat([cipher.update(m[1], 'utf8'), cipher.final(), cipher.getAuthTag()]);

const enc = { iter: ITER, salt: salt.toString('base64'), iv: iv.toString('base64'), data: data.toString('base64') };
const out = src
  .replace(m[0], '')
  .replace('<script>\nfunction initApp', `<script>const ENC=${JSON.stringify(enc)};</script>\n<script>\nfunction initApp`);

if (out.includes(m[1].trim().slice(0, 200)) || out.includes('class="run"')) {
  console.error('암호화되지 않은 본문이 남아 있습니다. 빌드를 중단합니다.');
  process.exit(1);
}
writeFileSync(join(here, 'index.html'), out);
console.log(`index.html 생성 완료 (${(out.length / 1024).toFixed(1)} KB)`);
