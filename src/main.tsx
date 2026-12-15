import { SAVE_KEY } from './saveKey';

const host = document.getElementById('root')!;
function retry(title: string, hint: string, action: string) {
  const pane = document.createElement('main');
  pane.className = 'save-busy';
  const heading = document.createElement('h1');
  heading.textContent = title;
  const detail = document.createElement('p');
  detail.textContent = hint;
  const button = document.createElement('button');
  button.textContent = action;
  button.onclick = () => location.reload();
  pane.append(heading, detail, button);
  host.replaceChildren(pane);
}

// Acquire the writer before importing the store: the module itself resumes
// offline time. A second tab must not read a snapshot and then wait to write.
let retired = false;
const lifetime = new Promise<void>(resolve => window.addEventListener('pagehide', () => {
  retired = true;
  resolve();
}, { once: true }));
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

async function openMountain() {
  if (retired) return;
  const { mount } = await import('./mount');
  if (!retired) mount(host);
}

async function start() {
  if (!navigator.locks || new URLSearchParams(location.search).get('sandbox') === 'sect-rts') {
    return openMountain();
  }
  return navigator.locks.request(SAVE_KEY, { ifAvailable: true }, async lock => {
    if (!lock) {
      retry('另一页正在修行', '本页已暂停。请关闭原页，再读取最新进度。', '读取最新存档');
      return;
    }
    await openMountain();
    await lifetime;
  });
}
void start().catch(error => {
  console.error(error);
  if (!retired) retry('山门未开', '山中雾重，请稍后再试。', '重新入山');
});
