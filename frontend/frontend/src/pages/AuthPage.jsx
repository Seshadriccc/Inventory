import { Link } from 'react-router-dom';

const campaignCopy = {
    staff: {
        eyebrow: 'INVENTORY, MADE SIMPLE',
        heading: 'Know what you have. Plan what’s next.',
        description: 'Keep every product, quantity, and value in one calm, clear workspace.',
    },
    buyer: {
        eyebrow: 'SHOP STOCKROOM',
        heading: 'Find the right things. Shop with confidence.',
        description: 'Browse available products, keep a cart, and checkout securely.',
    },
};

const registerCopy = {
    staff: {
        eyebrow: 'A FRESH START',
        heading: 'Your stock, all in one place.',
        description: 'Create your workspace and bring a little more clarity to every inventory day.',
    },
    buyer: {
        eyebrow: 'WELCOME TO THE SHOP',
        heading: 'Good finds start here.',
        description: 'Create a buyer account to explore products and check out when you’re ready.',
    },
};

export default function AuthPage({
    buyer,
    registering,
    title,
    intro,
    error,
    footer,
    children,
}) {
    const accountType = buyer ? 'buyer' : 'staff';
    const copy = registering ? registerCopy[accountType] : campaignCopy[accountType];

    return (
        <main className="auth-page">
            <section className="auth-layout">
                <aside className="auth-showcase">
                    <Link className="brand brand-light" to={buyer ? '/buyer/login' : '/login'}>
                        <span className="brand-mark">S</span>
                        <span>stockroom</span>
                    </Link>
                    <div className="showcase-copy">
                        <p className="eyebrow eyebrow-light">{copy.eyebrow}</p>
                        <h1>{copy.heading}</h1>
                        <p>{copy.description}</p>
                    </div>
                    <div className="showcase-foot">A better way to keep stock in check.</div>
                </aside>
                <div className="auth-form-panel">
                    <p className="eyebrow">{registering ? 'GET STARTED' : 'WELCOME BACK'}</p>
                    <h2>{title}</h2>
                    <p className="form-intro">{intro}</p>
                    {error && <div className="notice notice-error" role="alert">{error}</div>}
                    {children}
                    {footer}
                </div>
            </section>
        </main>
    );
}
