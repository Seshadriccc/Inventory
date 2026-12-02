// src/pages/Dashboard.jsx
import { Fragment, useState, useEffect, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/auth-context';
import api from '../api/axios';
import { getApiErrorMessage } from '../api/errors';
import AppHeader from '../components/AppHeader';
import { formatCurrency } from '../utils/currency';
import { getDaysUntilDate } from '../utils/date';
import AssistantChat from '../components/AssistantChat';

export default function Dashboard() {
    const [products, setProducts] = useState([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [openSalesProduct, setOpenSalesProduct] = useState(null);
    const [salesHistory, setSalesHistory] = useState({});
    const [salesNext, setSalesNext] = useState({});
    const [salesCount, setSalesCount] = useState({});
    const [salesLoadingFor, setSalesLoadingFor] = useState(null);
    const [salesError, setSalesError] = useState('');
    const { logout } = useContext(AuthContext);
    const navigate = useNavigate();

    useEffect(() => {
        let active = true;
        api.get('products/')
            .then((response) => {
                if (active) {
                    setProducts(response.data);
                }
            })
            .catch(() => {
                if (active) {
                    setError('We could not load your inventory. Please try again.');
                }
            })
            .finally(() => {
                if (active) {
                    setLoading(false);
                }
            });

        return () => {
            active = false;
        };
    }, []);

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this product? This cannot be undone.')) {
            return;
        }

        setError('');
        try {
            await api.delete(`products/${id}/`);
            setProducts((currentProducts) => currentProducts.filter((product) => product.id !== id));
        } catch {
            setError('The product could not be deleted. Please try again.');
        }
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const loadSalesHistory = async (productId, url, append = false) => {
        setSalesLoadingFor(productId);
        setSalesError('');
        try {
            const response = await api.get(url);
            const results = response.data.results || [];
            setSalesHistory((current) => ({
                ...current,
                [productId]: append
                    ? [...(current[productId] || []), ...results]
                    : results,
            }));
            setSalesNext((current) => ({ ...current, [productId]: response.data.next }));
            setSalesCount((current) => ({ ...current, [productId]: response.data.count }));
        } catch (requestError) {
            setSalesError(getApiErrorMessage(requestError, 'Sales history could not be loaded. Please try again.'));
        } finally {
            setSalesLoadingFor(null);
        }
    };

    const toggleSalesHistory = (productId) => {
        if (openSalesProduct === productId) {
            setOpenSalesProduct(null);
            return;
        }

        setOpenSalesProduct(productId);
        setSalesError('');
        if (!salesHistory[productId]) {
            loadSalesHistory(productId, `products/${productId}/sales/`);
        }
    };

    const filteredProducts = products.filter((product) =>
        [product.name, product.sku, product.category, product.contract_name, product.contract_number].some((value) =>
            String(value || '').toLowerCase().includes(search.trim().toLowerCase())
        )
    );
    const totalUnits = products.reduce((sum, product) => sum + Number(product.quantity), 0);
    const inventoryValue = products.reduce(
        (sum, product) => sum + Number(product.quantity) * Number(product.price),
        0
    );
    const expiryAlerts = products
        .map((product) => ({ ...product, daysUntilExpiry: getDaysUntilDate(product.expiry_date) }))
        .filter((product) => product.daysUntilExpiry !== null && product.daysUntilExpiry <= 30)
        .sort((first, second) => first.daysUntilExpiry - second.daysUntilExpiry);
    const discountRecommendations = products
        .filter((product) => product.discount_suggestion)
        .sort(
            (first, second) =>
                first.discount_suggestion.days_until_expiry
                - second.discount_suggestion.days_until_expiry
        );

    return (
        <main className="app-shell">
            <AppHeader homePath="/dashboard" label="Stockroom home">
                <span className="user-badge"><span className="status-dot" /> Inventory workspace</span>
                <Link className="button button-quiet" to="/register">Add staff account</Link>
                <button className="button button-quiet" onClick={handleLogout}>Log out</button>
            </AppHeader>

            <section className="dashboard-content">
                <div className="page-heading">
                    <div>
                        <p className="eyebrow">OVERVIEW</p>
                        <h1>Your inventory</h1>
                        <p className="page-subtitle">A clear view of what you have in stock.</p>
                    </div>
                    <Link className="button button-primary" to="/add-product">
                        <span aria-hidden="true">+</span> Add product
                    </Link>
                </div>

                <section className="stats-grid" aria-label="Inventory summary">
                    <article className="stat-card">
                        <span className="stat-label">Products</span>
                        <strong>{products.length}</strong>
                        <span className="stat-note">Unique items in your catalog</span>
                    </article>
                    <article className="stat-card">
                        <span className="stat-label">Units in stock</span>
                        <strong>{totalUnits.toLocaleString()}</strong>
                        <span className="stat-note">Across all products</span>
                    </article>
                    <article className="stat-card stat-card-accent">
                        <span className="stat-label">Inventory value</span>
                        <strong>{formatCurrency(inventoryValue)}</strong>
                        <span className="stat-note">Based on current quantities</span>
                    </article>
                </section>

                {!loading && expiryAlerts.length > 0 && (
                    <section className="expiry-panel" aria-label="Product expiry alerts" role="status">
                        <div className="expiry-heading">
                            <h2>Expiring products</h2>
                            <span>{expiryAlerts.length} {expiryAlerts.length === 1 ? 'alert' : 'alerts'}</span>
                        </div>
                        <ul className="expiry-list">
                            {expiryAlerts.map((product) => {
                                const days = product.daysUntilExpiry;
                                const alertLevel = days <= 10
                                    ? 'critical'
                                    : days <= 15
                                        ? 'warning'
                                        : 'soon';
                                const timing = days < 0
                                    ? `Expired ${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'} ago`
                                    : days === 0
                                        ? 'Expires today'
                                        : `Expires in ${days} ${days === 1 ? 'day' : 'days'}`;

                                return (
                                    <li className={`expiry-alert expiry-alert-${alertLevel}`} key={product.id}>
                                        <strong>{product.name}</strong>
                                        <span>{timing} · {product.expiry_date}</span>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                )}

                {!loading && discountRecommendations.length > 0 && (
                    <section className="discount-panel" aria-label="Expiry-based discount suggestions">
                        <div className="expiry-heading">
                            <h2>Discount suggestions</h2>
                            <span>Suggestions only · prices are not changed</span>
                        </div>
                        <p className="discount-explanation">
                            Rule: 10% within 30 days, 15% within 15 days, and 20% within 10 days;
                            add 5% for 20+ units (25% cap). Expired, undated, and out-of-stock
                            products are excluded. Suggestions never change the listed price.
                        </p>
                        <ul className="discount-list">
                            {discountRecommendations.map((product) => {
                                const suggestion = product.discount_suggestion;
                                return (
                                    <li className="discount-item" key={product.id}>
                                        <div className="discount-product">
                                            <strong>{product.name}</strong>
                                            <span>
                                                {product.category || 'Uncategorized'} · {suggestion.quantity} units ·
                                                {' '}{suggestion.days_until_expiry} days to expiry
                                            </span>
                                        </div>
                                        <div className="discount-prices">
                                            <span className="discount-badge">{suggestion.discount_percent}% off</span>
                                            <span>
                                                <del>{formatCurrency(Number(product.price))}</del>
                                                {' → '}
                                                <strong>{formatCurrency(Number(suggestion.suggested_price))}</strong>
                                            </span>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                )}

                <section className="inventory-panel">
                    <div className="panel-heading">
                        <div>
                            <h2>Product list</h2>
                            <p>{products.length} {products.length === 1 ? 'item' : 'items'} in your inventory</p>
                        </div>
                        <label className="search-field">
                            <span className="sr-only">Search products</span>
                            <span aria-hidden="true">⌕</span>
                            <input
                                type="search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search products..."
                            />
                        </label>
                    </div>

                    {error && <div className="notice notice-error" role="alert">{error}</div>}

                    <div className="table-scroll">
                        <table className="inventory-table">
                            <thead>
                                <tr>
                                    <th>Product</th>
                                    <th>SKU</th>
                                    <th>Category</th>
                                    <th>Quantity</th>
                                    <th>Unit price</th>
                                    <th>Contract name</th>
                                    <th>Contract number</th>
                                    <th>Expiry date</th>
                                    <th><span className="sr-only">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr><td className="table-message" colSpan="9">Loading your inventory...</td></tr>
                                ) : filteredProducts.length ? filteredProducts.map((product) => (
                                    <Fragment key={product.id}>
                                        <tr>
                                            <td className="product-name">{product.name}</td>
                                            <td><span className="sku-tag">{product.sku}</span></td>
                                            <td>{product.category || 'Uncategorized'}</td>
                                            <td>
                                                <span className={`quantity-tag ${Number(product.quantity) === 0 ? 'quantity-empty' : ''}`}>
                                                    {Number(product.quantity).toLocaleString()} units
                                                </span>
                                            </td>
                                            <td>{formatCurrency(Number(product.price))}</td>
                                            <td>{product.contract_name || '—'}</td>
                                            <td>{product.contract_number || '—'}</td>
                                            <td>{product.expiry_date || '—'}</td>
                                            <td>
                                                <div className="row-actions">
                                                    <Link to={`/edit-product/${product.id}`}>Edit</Link>
                                                    <button
                                                        className="text-button"
                                                        type="button"
                                                        aria-expanded={openSalesProduct === product.id}
                                                        disabled={salesLoadingFor !== null}
                                                        onClick={() => toggleSalesHistory(product.id)}
                                                    >
                                                        {openSalesProduct === product.id ? 'Hide sales' : 'Sales history'}
                                                    </button>
                                                    <button className="text-button text-danger" onClick={() => handleDelete(product.id)}>Delete</button>
                                                </div>
                                            </td>
                                        </tr>
                                        {openSalesProduct === product.id && (
                                            <tr className="sales-history-row">
                                                <td className="sales-history-cell" colSpan="9">
                                                    <section className="sales-history-panel" aria-label={`${product.name} sales history`}>
                                                        <div className="sales-history-heading">
                                                            <div>
                                                                <strong>{product.name} sales history</strong>
                                                                <span>
                                                                    Completed buyer checkouts · {salesCount[product.id] ?? '—'} records
                                                                </span>
                                                            </div>
                                                        </div>
                                                        {salesLoadingFor === product.id ? (
                                                            <p className="sales-history-message">Loading sales history...</p>
                                                        ) : salesError ? (
                                                            <p className="sales-history-error" role="alert">{salesError}</p>
                                                        ) : salesHistory[product.id]?.length ? (
                                                            <>
                                                                <ul className="sales-history-list">
                                                                    {salesHistory[product.id].map((sale) => (
                                                                        <li className="sales-history-entry" key={sale.id}>
                                                                            <div>
                                                                                <strong>Order #{sale.order_id}</strong>
                                                                                <span>{new Date(sale.sold_at).toLocaleString()}</span>
                                                                            </div>
                                                                            <div>
                                                                                <span>{sale.quantity} units × {formatCurrency(Number(sale.unit_price))}</span>
                                                                                <strong>{formatCurrency(Number(sale.line_total))}</strong>
                                                                            </div>
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                                {salesNext[product.id] && (
                                                                    <button
                                                                        className="button button-quiet sales-history-more"
                                                                        type="button"
                                                                        disabled={salesLoadingFor !== null}
                                                                        onClick={() => loadSalesHistory(product.id, salesNext[product.id], true)}
                                                                    >
                                                                        Load older sales
                                                                    </button>
                                                                )}
                                                            </>
                                                        ) : (
                                                            <p className="sales-history-message">
                                                                No completed buyer checkouts recorded for this product yet.
                                                            </p>
                                                        )}
                                                    </section>
                                                </td>
                                            </tr>
                                        )}
                                    </Fragment>
                                )) : (
                                    <tr>
                                        <td className="table-message" colSpan="9">
                                            {search ? 'No products match your search.' : 'Your inventory is empty. Add your first product to get started.'}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
                <p className="footer-note">Your inventory, always in order.</p>
            </section>
            <AssistantChat />
        </main>
    );
}