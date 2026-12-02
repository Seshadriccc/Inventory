import { useContext, useRef, useState } from 'react';
import api from '../api/axios';
import { getApiErrorMessage } from '../api/errors';
import { AuthContext } from '../context/auth-context';

const buyerPrompts = [
    'What products are available?',
    'Recommend a product for me.',
];

const staffPrompts = [
    'Which products sold the most in the last month?',
    'Suggest discounts based on expiry and stock.',
    'Which products expire soon?',
    'Which products have the lowest stock?',
];

export default function AssistantChat() {
    const { user } = useContext(AuthContext);
    const [open, setOpen] = useState(false);
    const [messages, setMessages] = useState([]);
    const [draft, setDraft] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const requestId = useRef(0);
    const activeRequest = useRef(null);
    const isBuyer = user?.role === 'buyer';
    const prompts = isBuyer ? buyerPrompts : staffPrompts;

    const sendMessage = async (value) => {
        const content = value.trim();
        if (!content || loading) {
            return;
        }

        const currentRequestId = ++requestId.current;
        const controller = new AbortController();
        activeRequest.current = controller;
        const history = messages.slice(-2).map(({ role, content: text }) => ({
            role,
            content: text.slice(0, 300),
        }));
        setMessages((current) => [...current, { role: 'user', content }]);
        setDraft('');
        setError('');
        setLoading(true);

        try {
            const response = await api.post(
                'assistant/chat/',
                { message: content, history },
                { signal: controller.signal }
            );
            if (requestId.current === currentRequestId) {
                setMessages((current) => [
                    ...current,
                    { role: 'assistant', content: response.data.reply },
                ]);
            }
        } catch (requestError) {
            if (requestId.current === currentRequestId && requestError.code !== 'ERR_CANCELED') {
                setError(
                    getApiErrorMessage(
                        requestError,
                        'Local AI is unavailable. Check that Ollama and qwen3:8b are running.'
                    )
                );
            }
        } finally {
            if (requestId.current === currentRequestId) {
                setLoading(false);
                activeRequest.current = null;
            }
        }
    };

    const clearHistory = () => {
        requestId.current += 1;
        activeRequest.current?.abort();
        activeRequest.current = null;
        setMessages([]);
        setDraft('');
        setError('');
        setLoading(false);
    };

    return (
        <aside className="assistant-widget">
            {open && (
                <section className="assistant-panel" role="dialog" aria-label="Local inventory assistant">
                    <header className="assistant-header">
                        <div>
                            <strong>{isBuyer ? 'Shopping assistant' : 'Inventory assistant'}</strong>
                            <span>Local AI · Qwen3 8B</span>
                        </div>
                        <div className="assistant-header-actions">
                            <button
                                className="assistant-clear"
                                type="button"
                                onClick={clearHistory}
                                disabled={!messages.length && !error && !draft}
                            >
                                Clear history
                            </button>
                            <button
                                className="assistant-close"
                                type="button"
                                aria-label="Close assistant"
                                onClick={() => setOpen(false)}
                            >
                                ×
                            </button>
                        </div>
                    </header>

                    <div className="assistant-messages" role="log" aria-live="polite">
                        {messages.length === 0 && (
                            <div className="assistant-welcome">
                                {isBuyer
                                    ? 'Ask about products currently available to buy. Other questions use local AI.'
                                    : 'Sales, stock, expiry, and discount questions use quick database rules. Other questions use local AI.'}
                            </div>
                        )}
                        {messages.map((message, index) => (
                            <p
                                className={`assistant-message assistant-message-${message.role}`}
                                key={`${message.role}-${index}`}
                            >
                                {message.content}
                            </p>
                        ))}
                        {loading && <p className="assistant-thinking">Checking inventory…</p>}
                    </div>

                    {messages.length === 0 && (
                        <div className="assistant-prompts">
                            {prompts.map((prompt) => (
                                <button
                                    key={prompt}
                                    type="button"
                                    disabled={loading}
                                    onClick={() => sendMessage(prompt)}
                                >
                                    {prompt}
                                </button>
                            ))}
                        </div>
                    )}

                    {error && <p className="assistant-error" role="alert">{error}</p>}
                    <form
                        className="assistant-form"
                        onSubmit={(event) => {
                            event.preventDefault();
                            sendMessage(draft);
                        }}
                    >
                        <input
                            aria-label="Ask the assistant"
                            autoComplete="off"
                            maxLength="300"
                            onChange={(event) => setDraft(event.target.value)}
                            placeholder="Ask a question..."
                            value={draft}
                        />
                        <button type="submit" disabled={loading || !draft.trim()}>
                            Send
                        </button>
                    </form>
                </section>
            )}

            <button
                className="assistant-launcher"
                type="button"
                aria-expanded={open}
                onClick={() => setOpen((current) => !current)}
            >
                {open ? 'Close assistant' : 'Ask AI'}
            </button>
        </aside>
    );
}
