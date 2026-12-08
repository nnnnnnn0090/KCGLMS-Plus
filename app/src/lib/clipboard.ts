/**
 * クリップボードへの書き込み。
 *
 * Clipboard API が使えない・拒否されたときは、画面外の textarea を選択して
 * `document.execCommand('copy')` で写す。
 */

/**
 * 文字列をクリップボードへ写す。
 *
 * @returns 写せたら true
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      void error;
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (error) {
    void error;
    return false;
  }
}
