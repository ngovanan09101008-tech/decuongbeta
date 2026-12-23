// ai-solver.js — Tiện ích tự giải đề trắc nghiệm bằng Gemini AI
// Gắn vào index.html bằng dòng: <script src="./ai-solver.js"></script> trước thẻ </body>

(function () {
  const STORAGE_KEY = 'decuong_gemini_api_key';

  function getApiKey() {
    return localStorage.getItem(STORAGE_KEY) || '';
  }

  function setApiKey(key) {
    localStorage.setItem(STORAGE_KEY, (key || '').trim());
  }

  async function solveWithGemini(questionsText) {
    const apiKey = getApiKey();
    if (!apiKey) {
      throw new Error('Bạn chưa nhập Gemini API Key. Vui lòng nhập Key trước khi giải.');
    }

    const prompt = `Bạn là giáo viên giải đề trắc nghiệm. Hãy đọc các câu hỏi dưới đây và trả về JSON thuần (không bọc markdown) theo đúng định dạng mảng sau:
[
  {
    "cau": "1",
    "dap_an": "A",
    "giai_thich": "Giải thích ngắn gọn lý do chọn đáp án này"
  }
]

Nếu đề bài có câu Đúng/Sai hoặc trả lời ngắn, vẫn ghi đáp án rõ ràng vào trường "dap_an".

Nội dung đề cương:
${questionsText}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json'
          }
        })
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Lỗi API (${res.status}): ${errText}`);
    }

    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
    return JSON.parse(raw);
  }

  // Tạo giao diện nút nổi và bảng giải AI
  function initUI() {
    if (document.getElementById('gemini-ai-fab')) return;

    const style = document.createElement('style');
    style.textContent = `
      #gemini-ai-fab {
        position: fixed;
        right: 16px;
        bottom: 20px;
        z-index: 9999;
        background: #1E40AF;
        color: #fff;
        border: none;
        border-radius: 999px;
        padding: 12px 18px;
        font-family: system-ui, -apple-system, sans-serif;
        font-size: 14px;
        font-weight: 600;
        box-shadow: 0 6px 20px rgba(30, 64, 175, 0.35);
        cursor: pointer;
      }
      #gemini-ai-modal {
        position: fixed;
        inset: 0;
        z-index: 10000;
        background: rgba(15, 23, 42, 0.55);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 12px;
        font-family: system-ui, -apple-system, sans-serif;
      }
      #gemini-ai-panel {
        width: 100%;
        max-width: 560px;
        max-height: 90vh;
        overflow-y: auto;
        background: #fff;
        color: #0f172a;
        border-radius: 16px;
        padding: 18px;
        box-shadow: 0 20px 40px rgba(0,0,0,0.25);
      }
      #gemini-ai-panel h3 {
        margin: 0 0 12px;
        font-size: 18px;
        color: #1E40AF;
      }
      #gemini-ai-panel label {
        display: block;
        font-size: 13px;
        font-weight: 600;
        margin: 10px 0 4px;
      }
      #gemini-ai-panel input,
      #gemini-ai-panel textarea {
        width: 100%;
        box-sizing: border-box;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        padding: 10px;
        font-size: 14px;
        font-family: inherit;
      }
      #gemini-ai-panel textarea {
        min-height: 140px;
        resize: vertical;
      }
      .gai-row {
        display: flex;
        gap: 8px;
        margin-top: 12px;
        flex-wrap: wrap;
      }
      .gai-btn {
        border: none;
        border-radius: 10px;
        padding: 10px 14px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
      .gai-btn-primary { background: #1E40AF; color: #fff; flex: 1; }
      .gai-btn-secondary { background: #e2e8f0; color: #0f172a; }
      .gai-btn-close { background: #fee2e2; color: #991b1b; }
      #gemini-ai-status {
        margin-top: 10px;
        font-size: 13px;
        color: #475569;
      }
      #gemini-ai-results {
        margin-top: 14px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .gai-card {
        border: 1px solid #e2e8f0;
        border-left: 4px solid #1E40AF;
        border-radius: 10px;
        padding: 10px 12px;
        background: #f8fafc;
        font-size: 14px;
        line-height: 1.45;
      }
      .gai-ans {
        color: #15803d;
        font-weight: 700;
      }
    `;
    document.head.appendChild(style);

    const fab = document.createElement('button');
    fab.id = 'gemini-ai-fab';
    fab.textContent = '✨ Giải AI';
    document.body.appendChild(fab);

    const modal = document.createElement('div');
    modal.id = 'gemini-ai-modal';
    modal.innerHTML = `
      <div id="gemini-ai-panel">
        <h3>✨ Tự giải đề cương bằng Gemini AI</h3>
        <label for="gai-key">Gemini API Key (chỉ lưu trên máy bạn)</label>
        <div class="gai-row" style="margin-top:0;">
          <input id="gai-key" type="password" placeholder="Dán API Key từ aistudio.google.com..." style="flex:1;" />
          <button id="gai-save-key" class="gai-btn gai-btn-secondary" type="button">Lưu Key</button>
        </div>

        <label for="gai-input">Nội dung câu hỏi đề cương</label>
        <textarea id="gai-input" placeholder="Dán danh sách câu hỏi vào đây hoặc bấm 'Lấy chữ từ trang'..."></textarea>

        <div class="gai-row">
          <button id="gai-grab" class="gai-btn gai-btn-secondary" type="button">Lấy chữ từ trang</button>
          <button id="gai-solve" class="gai-btn gai-btn-primary" type="button">Giải đề ngay</button>
          <button id="gai-close" class="gai-btn gai-btn-close" type="button">Đóng</button>
        </div>

        <div id="gemini-ai-status"></div>
        <div id="gemini-ai-results"></div>
      </div>
    `;
    document.body.appendChild(modal);

    const keyInput = modal.querySelector('#gai-key');
    const inputArea = modal.querySelector('#gai-input');
    const statusEl = modal.querySelector('#gemini-ai-status');
    const resultsEl = modal.querySelector('#gemini-ai-results');

    keyInput.value = getApiKey();

    fab.addEventListener('click', () => {
      keyInput.value = getApiKey();
      modal.style.display = 'flex';
    });

    modal.querySelector('#gai-close').addEventListener('click', () => {
      modal.style.display = 'none';
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.style.display = 'none';
    });

    modal.querySelector('#gai-save-key').addEventListener('click', () => {
      setApiKey(keyInput.value);
      statusEl.textContent = 'Đã lưu API Key vào trình duyệt của bạn.';
    });

    modal.querySelector('#gai-grab').addEventListener('click', () => {
      const appEl = document.getElementById('app') || document.body;
      const text = (appEl.innerText || '').trim();
      if (!text) {
        statusEl.textContent = 'Không tìm thấy nội dung câu hỏi trên trang.';
        return;
      }
      inputArea.value = text.slice(0, 15000);
      statusEl.textContent = 'Đã lấy nội dung từ trang hiện tại. Hãy kiểm tra rồi bấm "Giải đề ngay".';
    });

    modal.querySelector('#gai-solve').addEventListener('click', async () => {
      const text = inputArea.value.trim();
      if (!text) {
        statusEl.textContent = 'Vui lòng dán nội dung câu hỏi trước.';
        return;
      }
      if (keyInput.value.trim()) {
        setApiKey(keyInput.value);
      }

      statusEl.textContent = 'Đang gửi Gemini giải đề, vui lòng chờ...';
      resultsEl.innerHTML = '';

      try {
        const answers = await solveWithGemini(text);
        if (!Array.isArray(answers) || answers.length === 0) {
          statusEl.textContent = 'Không nhận được đáp án phù hợp.';
          return;
        }
        statusEl.textContent = `Đã giải xong ${answers.length} câu!`;
        resultsEl.innerHTML = answers
          .map(
            (item) => `
            <div class="gai-card">
              <div><strong>Câu ${item.cau}:</strong> <span class="gai-ans">${item.dap_an}</span></div>
              ${item.giai_thich ? `<div style="margin-top:4px;color:#334155;">${item.giai_thich}</div>` : ''}
            </div>`
          )
          .join('');
      } catch (err) {
        statusEl.textContent = err.message || 'Có lỗi xảy ra khi gọi AI.';
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUI);
  } else {
    initUI();
  }
})();
