import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { getApiErrorMessage } from '../api/errors';
import AuthPage from './AuthPage';

export default function Register({ buyer = false }) {
    const [formData, setFormData] = useState({ username: '', email: '', password: '' });
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const navigate = useNavigate();

    const handleChange = (event) => {
        setFormData({ ...formData, [event.target.name]: event.target.value });
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError('');
        setSubmitting(true);

        try {
            const endpoint = buyer ? 'auth/buyer/register/' : 'auth/register/';
            await api.post(endpoint, formData);
            navigate(buyer ? '/buyer/login' : '/dashboard');
        } catch (requestError) {
            setError(getApiErrorMessage(requestError, 'Your account could not be created. Please try again.'));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AuthPage
            buyer={buyer}
            registering
            title="Create your account"
            intro={buyer ? 'Create an account to start shopping.' : 'Set up your workspace in just a moment.'}
            error={error}
            footer={
                <>
                    <p className="auth-switch">
                        Already have an account? <Link to={buyer ? '/buyer/login' : '/login'}>Sign in</Link>
                    </p>
                    {buyer && (
                        <p className="auth-switch auth-switch-secondary">
                            Managing stock? <Link to="/login">Staff sign in</Link>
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
                        name="username"
                        value={formData.username}
                        onChange={handleChange}
                        placeholder="Choose a username"
                        required
                    />
                </label>
                <label className="field">
                    <span>Email <span className="field-optional">Optional</span></span>
                    <input
                        autoComplete="email"
                        className="input-control"
                        name="email"
                        type="email"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder="you@example.com"
                    />
                </label>
                <label className="field">
                    <span>Password</span>
                    <input
                        autoComplete="new-password"
                        className="input-control"
                        name="password"
                        type="password"
                        value={formData.password}
                        onChange={handleChange}
                        placeholder="At least 8 characters"
                        minLength="8"
                        required
                    />
                </label>
                <button className="button button-primary button-full" type="submit" disabled={submitting}>
                    {submitting ? 'Creating account...' : 'Create account'}
                </button>
            </form>
        </AuthPage>
    );
}
