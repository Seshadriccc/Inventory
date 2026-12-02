import { Link } from 'react-router-dom';

export default function AppHeader({ homePath, label, children }) {
    return (
        <header className="topbar">
            <Link className="brand" to={homePath} aria-label={label}>
                <span className="brand-mark">S</span>
                <span>stockroom</span>
            </Link>
            <div className="topbar-actions">{children}</div>
        </header>
    );
}
