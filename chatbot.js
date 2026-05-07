/**
 * AI Chatbot Widget — Groq-powered inventory assistant
 * Renders a floating chat button on every authenticated page.
 * Uses Groq API (llama-3.1-8b-instant) to answer warehouse/inventory queries.
 *
 * ── HOW TO SET YOUR GROQ API KEY ────────────────────────────────────────────
 *   Replace the placeholder string below with your actual Groq API key.
 *   Your key starts with "gsk_..."
 *   Get one free at: https://console.groq.com
 * ────────────────────────────────────────────────────────────────────────────
 */

// ╔══════════════════════════════════════════════════════════════════════╗
// ║  CONFIGURE YOUR GROQ API KEY                                         ║
// ║  For local dev: paste your key into the string below.                ║
// ║  For production: set window.GROQ_API_KEY in a separate, gitignored   ║
// ║  config.local.js loaded BEFORE this script.                          ║
// ║  NEVER commit a real key to git.                                     ║
const GROQ_API_KEY = (typeof window !== 'undefined' && window.GROQ_API_KEY) || 'YOUR_GROQ_API_KEY_HERE';
// ╚══════════════════════════════════════════════════════════════════════╝

const GROQ_MODEL   = 'llama-3.1-8b-instant';
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

const SYSTEM_PROMPT = `You are an intelligent assistant for a Web-Based Inventory and Warehouse Management System built with Node.js, Express, MySQL frontend in HTML/CSS/JavaScript.

SYSTEM MODULES:
- Products: create, view, update, delete products (inventory_manager, admin)
- Stock-In: request stock inward (inventory_manager creates, warehouse_manager approves/rejects)
- Stock-Out: request stock outward (warehouse_staff creates, warehouse_manager approves/rejects)
- Locations: manage warehouse zones/sections/racks, assign products (warehouse_manager, admin)
- Tracking: view full history of all stock-in and stock-out requests
- Users: manage user accounts, approve registrations (admin only)

ROLES: admin (full access), inventory_manager, warehouse_manager, warehouse_staff

AI/ML FEATURES IN THIS SYSTEM:
1. DEMAND FORECAST (Linear Regression - Dashboard):
   - Trains on 90 days of historical stock-out data
   - Predicts demand for next 7 days per product
   - Reports MAE (Mean Absolute Error) and RMSE (Root Mean Squared Error)
   - Higher demand products shown first
   - Trend: increasing / stable / decreasing

2. ANOMALY DETECTION (Isolation Forest - Dashboard):
   - Detects abnormal stock-out transactions using 4 features:
     * Quantity z-score (unusually high quantity)
     * Daily frequency z-score (too many transactions in one day)
     * User repeat z-score (same user doing many transactions)
     * Hour deviation (transactions at unusual hours e.g. 2 AM)
   - Reports Precision, Recall, False Positive Rate, TP/FP/FN/TN
   - Anomaly score 0-1: above 0.62 = flagged
   - Flagged transactions shown with red ANOMALY badge on Tracking page

3. LOCATION UTILISATION (ML Scoring - Locations page):
   - Scores each location 0-100 using weighted features:
     * Product count (40%), Stock volume (35%), Retrieval frequency (25%)
   - Classifications: Overloaded (>=80), Normal (20-79), Underutilised (<20)
   - Smart alerts generated for overloaded and underutilised zones
   - Shows classification accuracy

INTERPRETING RESULTS:
- Low MAE/RMSE = more accurate demand forecast
- High Precision = few false alarms in anomaly detection
- High Recall = catches most real anomalies
- Overloaded location = consider redistributing products to other zones
- Underutilised location = consider consolidating stock there

Be concise, professional, and practical. If asked about something outside this system, politely redirect.`;

// Conversation history for multi-turn context
let chatHistory = [];

/**
 * Create and inject the chatbot UI into the page.
 * Called automatically on DOMContentLoaded by chatbot-init below.
 */
function initChatbot() {
    // Inject CSS
    const style = document.createElement('style');
    style.textContent = `
        #chatbot-fab {
            position: fixed; bottom: 28px; right: 28px; z-index: 9999;
            width: 56px; height: 56px; border-radius: 50%;
            background: linear-gradient(135deg, #a78bfa 0%, #22d3ee 100%);
            color: #fff; border: none; cursor: pointer;
            box-shadow: 0 8px 24px rgba(124,58,237,0.4), 0 0 24px rgba(34,211,238,0.3);
            font-size: 1.4rem;
            display: flex; align-items: center; justify-content: center;
            transition: transform 0.25s cubic-bezier(0.4,0,0.2,1), box-shadow 0.25s;
            font-family: 'Inter', system-ui, sans-serif;
        }
        #chatbot-fab::before {
            content: ''; position: absolute; inset: -4px;
            border-radius: 50%; border: 2px solid rgba(167,139,250,0.5);
            animation: cb-pulse 2.4s ease-in-out infinite;
            pointer-events: none;
        }
        @keyframes cb-pulse {
            0%, 100% { transform: scale(1);    opacity: 0.7; }
            50%      { transform: scale(1.18); opacity: 0;   }
        }
        #chatbot-fab:hover { transform: scale(1.1); box-shadow: 0 12px 32px rgba(124,58,237,0.55), 0 0 32px rgba(34,211,238,0.45); }

        #chatbot-window {
            position: fixed; bottom: 96px; right: 28px; z-index: 9998;
            width: 380px; max-height: 560px; border-radius: 16px;
            background: rgba(17, 21, 31, 0.85);
            backdrop-filter: blur(20px) saturate(180%);
            -webkit-backdrop-filter: blur(20px) saturate(180%);
            border: 1px solid rgba(255,255,255,0.1);
            box-shadow: 0 24px 64px rgba(0,0,0,0.5), 0 0 0 1px rgba(167,139,250,0.15), inset 0 1px 0 rgba(255,255,255,0.06);
            display: none; flex-direction: column; overflow: hidden;
            font-family: 'Inter', system-ui, sans-serif;
            animation: cb-slide-up 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        @keyframes cb-slide-up {
            from { opacity: 0; transform: translateY(20px) scale(0.95); }
            to   { opacity: 1; transform: translateY(0)    scale(1);    }
        }
        #chatbot-window.open { display: flex; }

        #chatbot-header {
            background: linear-gradient(135deg, rgba(167,139,250,0.18), rgba(34,211,238,0.10));
            border-bottom: 1px solid rgba(255,255,255,0.08);
            color: #f1f5f9; padding: 14px 18px;
            display: flex; justify-content: space-between; align-items: center;
        }
        #chatbot-header .cb-title { font-weight: 600; font-size: 0.95rem; letter-spacing: -0.01em; display: flex; align-items: center; gap: 8px; }
        #chatbot-header .cb-title::before {
            content: '✦'; color: #a78bfa;
            text-shadow: 0 0 12px rgba(167,139,250,0.8);
            font-size: 1rem;
        }
        #chatbot-header .cb-sub   { font-size: 0.72rem; color: #94a3b8; margin-top: 2px; letter-spacing: 0.02em; }
        #chatbot-close {
            background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1);
            color: #cbd5e1; font-size: 0.9rem;
            cursor: pointer; padding: 4px 9px; line-height: 1; border-radius: 6px;
            transition: background 0.2s, color 0.2s;
        }
        #chatbot-close:hover { background: rgba(244,63,94,0.18); color: #fff; }

        #chatbot-messages {
            flex: 1; overflow-y: auto; padding: 16px;
            display: flex; flex-direction: column; gap: 10px;
            background: transparent;
            scrollbar-width: thin;
            scrollbar-color: rgba(255,255,255,0.12) transparent;
        }
        #chatbot-messages::-webkit-scrollbar { width: 6px; }
        #chatbot-messages::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.12); border-radius: 999px; }
        .cb-msg {
            max-width: 85%; padding: 10px 14px; border-radius: 12px;
            font-size: 0.86rem; line-height: 1.5; word-wrap: break-word;
            animation: cb-msg-in 0.25s cubic-bezier(0.4,0,0.2,1);
        }
        @keyframes cb-msg-in {
            from { opacity: 0; transform: translateY(6px); }
            to   { opacity: 1; transform: translateY(0);   }
        }
        .cb-msg.user {
            background: linear-gradient(135deg, #a78bfa 0%, #22d3ee 100%);
            color: #fff;
            align-self: flex-end; border-bottom-right-radius: 4px;
            box-shadow: 0 2px 8px rgba(124,58,237,0.3);
        }
        .cb-msg.bot {
            background: rgba(255,255,255,0.05);
            color: #e2e8f0;
            border: 1px solid rgba(255,255,255,0.08);
            align-self: flex-start; border-bottom-left-radius: 4px;
        }
        .cb-msg.typing { color: #94a3b8; font-style: italic; }

        #chatbot-input-area {
            display: flex; gap: 8px; padding: 12px;
            border-top: 1px solid rgba(255,255,255,0.08);
            background: rgba(0,0,0,0.2);
        }
        #chatbot-input {
            flex: 1; padding: 10px 14px;
            background: rgba(255,255,255,0.04);
            color: #f1f5f9;
            border: 1px solid rgba(255,255,255,0.1);
            border-radius: 999px; font-size: 0.88rem; outline: none;
            font-family: inherit;
            transition: border-color 0.2s, background 0.2s, box-shadow 0.2s;
        }
        #chatbot-input::placeholder { color: #64748b; }
        #chatbot-input:focus {
            border-color: rgba(167,139,250,0.55);
            background: rgba(255,255,255,0.06);
            box-shadow: 0 0 0 3px rgba(167,139,250,0.18);
        }
        #chatbot-send {
            background: linear-gradient(135deg, #a78bfa 0%, #22d3ee 100%);
            color: #fff; border: none;
            border-radius: 50%; width: 38px; height: 38px;
            cursor: pointer; font-size: 1rem; flex-shrink: 0;
            display: flex; align-items: center; justify-content: center;
            transition: transform 0.2s, box-shadow 0.2s, filter 0.2s;
            box-shadow: 0 4px 12px rgba(124,58,237,0.35);
        }
        #chatbot-send:hover { transform: scale(1.06); box-shadow: 0 6px 18px rgba(124,58,237,0.5), 0 0 18px rgba(34,211,238,0.4); }
        #chatbot-send:disabled { background: rgba(255,255,255,0.08); color: #64748b; cursor: not-allowed; box-shadow: none; }
    `;
    document.head.appendChild(style);

    // Inject HTML
    const fab = document.createElement('button');
    fab.id = 'chatbot-fab';
    fab.title = 'Stockwise AI Assistant';
    fab.innerHTML = '✦';

    const win = document.createElement('div');
    win.id = 'chatbot-window';
    win.innerHTML = `
        <div id="chatbot-header">
            <div>
                <div class="cb-title">Stockwise AI Assistant</div>
                <div class="cb-sub">RAG · LLM · Groq · llama-3.1-8b</div>
            </div>
            <button id="chatbot-close" title="Close">✕</button>
        </div>
        <div id="chatbot-messages">
            <div class="cb-msg bot">
                Hello! I'm your Warehouse AI Assistant. I can help you understand the system,
                explain inventory concepts, interpret anomaly alerts, and answer questions
                about roles and permissions. How can I help you today?
            </div>
        </div>
        <div id="chatbot-input-area">
            <input id="chatbot-input" type="text" placeholder="Ask me anything about the system…" autocomplete="off" />
            <button id="chatbot-send" title="Send">➤</button>
        </div>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(win);

    // Events
    fab.addEventListener('click', () => win.classList.toggle('open'));
    document.getElementById('chatbot-close').addEventListener('click', () => win.classList.remove('open'));
    document.getElementById('chatbot-send').addEventListener('click', sendMessage);
    document.getElementById('chatbot-input').addEventListener('keydown', e => {
        if (e.key === 'Enter') sendMessage();
    });
}

/**
 * Append a message bubble to the chat window.
 */
function appendMessage(role, text) {
    const messages = document.getElementById('chatbot-messages');
    const div = document.createElement('div');
    div.className = 'cb-msg ' + (role === 'user' ? 'user' : 'bot');
    div.textContent = text;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
    return div;
}

/**
 * Send the user's message to Groq API and stream the reply.
 */
async function sendMessage() {
    const input  = document.getElementById('chatbot-input');
    const sendBtn = document.getElementById('chatbot-send');
    const text = input.value.trim();
    if (!text) return;

    input.value = '';
    sendBtn.disabled = true;
    appendMessage('user', text);

    // Add to history for multi-turn context
    chatHistory.push({ role: 'user', content: text });

    // Show typing indicator
    const messages = document.getElementById('chatbot-messages');
    const typingDiv = document.createElement('div');
    typingDiv.className = 'cb-msg bot typing';
    typingDiv.textContent = 'Thinking…';
    messages.appendChild(typingDiv);
    messages.scrollTop = messages.scrollHeight;

    try {
        const response = await fetch(GROQ_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + GROQ_API_KEY
            },
            body: JSON.stringify({
                model: GROQ_MODEL,
                max_tokens: 512,
                messages: [
                    { role: 'system', content: SYSTEM_PROMPT },
                    ...chatHistory
                ]
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error?.message || 'Groq API error');
        }

        const reply = data.choices?.[0]?.message?.content || 'No response received.';
        chatHistory.push({ role: 'assistant', content: reply });

        typingDiv.remove();
        appendMessage('bot', reply);

    } catch (err) {
        typingDiv.remove();
        appendMessage('bot', '⚠ Error: ' + err.message +
            '. Check your GROQ_API_KEY in chatbot.js and try again.');
    } finally {
        sendBtn.disabled = false;
        input.focus();
    }
}

// Auto-initialise when DOM is ready (skips login page)
document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('index.html') || window.location.pathname === '/') return;
    initChatbot();
});
