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
            background: #2c3e50; color: #fff; border: none; cursor: pointer;
            box-shadow: 0 4px 14px rgba(0,0,0,0.3); font-size: 1.5rem;
            display: flex; align-items: center; justify-content: center;
            transition: background 0.25s, transform 0.2s;
        }
        #chatbot-fab:hover { background: #3d5166; transform: scale(1.08); }

        #chatbot-window {
            position: fixed; bottom: 96px; right: 28px; z-index: 9998;
            width: 360px; max-height: 520px; border-radius: 12px;
            background: #fff; box-shadow: 0 8px 32px rgba(0,0,0,0.2);
            display: none; flex-direction: column; overflow: hidden;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        }
        #chatbot-window.open { display: flex; }

        #chatbot-header {
            background: #2c3e50; color: #fff; padding: 14px 18px;
            display: flex; justify-content: space-between; align-items: center;
        }
        #chatbot-header .cb-title { font-weight: 700; font-size: 0.98rem; }
        #chatbot-header .cb-sub   { font-size: 0.75rem; color: #bdc3c7; margin-top:2px; }
        #chatbot-close {
            background: none; border: none; color: #fff; font-size: 1.2rem;
            cursor: pointer; padding: 0; line-height:1;
        }

        #chatbot-messages {
            flex: 1; overflow-y: auto; padding: 14px;
            display: flex; flex-direction: column; gap: 10px;
            background: #f8f9fa;
        }
        .cb-msg {
            max-width: 85%; padding: 10px 14px; border-radius: 10px;
            font-size: 0.88rem; line-height: 1.45; word-wrap: break-word;
        }
        .cb-msg.user {
            background: #3498db; color: #fff;
            align-self: flex-end; border-bottom-right-radius: 3px;
        }
        .cb-msg.bot {
            background: #fff; color: #2c3e50; border: 1px solid #e0e0e0;
            align-self: flex-start; border-bottom-left-radius: 3px;
        }
        .cb-msg.typing { color: #888; font-style: italic; }

        #chatbot-input-area {
            display: flex; gap: 8px; padding: 12px;
            border-top: 1px solid #e0e0e0; background: #fff;
        }
        #chatbot-input {
            flex: 1; padding: 9px 12px; border: 1px solid #ccc;
            border-radius: 20px; font-size: 0.88rem; outline: none;
            transition: border-color 0.2s;
        }
        #chatbot-input:focus { border-color: #3498db; }
        #chatbot-send {
            background: #3498db; color: #fff; border: none;
            border-radius: 50%; width: 36px; height: 36px;
            cursor: pointer; font-size: 1rem; flex-shrink: 0;
            display: flex; align-items: center; justify-content: center;
            transition: background 0.2s;
        }
        #chatbot-send:hover { background: #2980b9; }
        #chatbot-send:disabled { background: #aaa; cursor: not-allowed; }
    `;
    document.head.appendChild(style);

    // Inject HTML
    const fab = document.createElement('button');
    fab.id = 'chatbot-fab';
    fab.title = 'AI Assistant';
    fab.innerHTML = '💬';

    const win = document.createElement('div');
    win.id = 'chatbot-window';
    win.innerHTML = `
        <div id="chatbot-header">
            <div>
                <div class="cb-title">🤖 Warehouse AI Assistant</div>
                <div class="cb-sub">Powered by Groq · llama-3.1-8b-instant</div>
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
