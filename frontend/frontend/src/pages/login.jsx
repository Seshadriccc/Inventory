// src/pages/Login.jsx
import { useState, useContext } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AuthContext } from '../context/auth-context';
import AuthPage from './AuthPage';

export default function Login({ buyer = false }) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const { login } = useContext(AuthContext);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        try {
            await login(username, password, buyer ? 'buyer' : 'staff');
            navigate(buyer ? '/shop' : '/dashboard');
        } catch {
            setError('Those details are invalid or belong to a different sign-in portal.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AuthPage
            buyer={buyer}
            registering={false}
            title="Sign in to your account"
            intro={buyer ? 'Sign in to browse products and place an order.' : 'Enter your details to open your inventory.'}
            error={error}
            footer={
                <>
                    <p className="auth-switch">
                        {buyer
                            ? <>New to shopping with us? <Link to="/buyer/register">Create an account</Link></>
                            : <>Shopping as a buyer? <Link to="/buyer/login">Buyer sign in</Link></>}
                    </p>
                    {buyer && (
                        <p className="auth-switch auth-switch-secondary">
                            Manage inventory? <Link to="/login">Staff sign in</Link>
                        </p>
                    )}
                </>
            }
        >
            <form className="form-stack" onSubmit={handleSubmit}>
                <label className="field">
                    <span>Username</span>
                    <input
                        autoComplete="username"
                        className="input-control"
                        type="text"
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        placeholder="Your username"
                        required
                    />
                </label>
                <label className="field">
                    <span>Password</span>
                    <input
                        autoComplete="current-password"
                        className="input-control"
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="Your password"
                        required
                    />
                </label>
                <button className="button button-primary button-full" type="submit" disabled={submitting}>
                    {submitting ? 'Signing in...' : 'Sign in'}
                </button>
            </form>
        </AuthPage>
    );
}