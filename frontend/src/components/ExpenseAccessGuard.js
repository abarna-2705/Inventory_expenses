import React, { useState, useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Lock, ShieldAlert, KeyRound, Clock, CheckCircle2, XCircle, Send, Sparkles, FileText } from 'lucide-react';
import { expensePermissionAPI } from '../services/api';
import LoadingSpinner from './LoadingSpinner';
import { MODULE_PERMISSIONS, canAccessExpenses, canAccessInventory } from '../utils/moduleAccess';
import { syncCurrentUser } from '../store/slices/authSlice';

const ExpenseAccessGuard = ({ children, module = MODULE_PERMISSIONS.EXPENSES }) => {
    const dispatch = useDispatch();
    const { user } = useSelector((state) => state.auth);
    const [loading, setLoading] = useState(true);
    const [hasAccess, setHasAccess] = useState(false);
    const [isDefaultAccess, setIsDefaultAccess] = useState(false);
    const [ticket, setTicket] = useState(null);
    const [requestStatus, setRequestStatus] = useState(null);

    // Modal state
    const [showModal, setShowModal] = useState(false);
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    const requestedModule = String(module || MODULE_PERMISSIONS.EXPENSES).toUpperCase();
    const requestedModuleLabel = requestedModule === MODULE_PERMISSIONS.EXPENSES ? 'Expenses' : 'Inventory';
    const canAccessRequestedModule = requestedModule === MODULE_PERMISSIONS.EXPENSES
        ? canAccessExpenses(user)
        : canAccessInventory(user);

    const fetchStatus = useCallback(async () => {
        // Immediate synchronous check from authenticated user's module permission
        if (canAccessRequestedModule) {
            setHasAccess(true);
            setIsDefaultAccess(false);
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            const res = await expensePermissionAPI.checkStatus(requestedModule);
            if (res.data?.success) {
                setHasAccess(res.data.hasAccess);
                setIsDefaultAccess(res.data.isDefaultAccess);
                setRequestStatus(res.data.requestStatus);
                setTicket(res.data.ticket);

                // Keep auth state in sync so nav menus reflect newly approved module access immediately.
                if (res.data.modulePermission && user?.id) {
                    dispatch(syncCurrentUser({ id: user.id, modulePermission: res.data.modulePermission }));
                }
            }
        } catch (err) {
            console.error('Error checking expense permission status:', err);
            if (canAccessRequestedModule) {
                setHasAccess(true);
            }
        } finally {
            setLoading(false);
        }
    }, [canAccessRequestedModule, requestedModule, dispatch, user?.id]);

    useEffect(() => {
        fetchStatus();
    }, [fetchStatus]);


    const handleOpenModal = () => {
        setReason('');
        setErrorMsg('');
        setSuccessMsg('');
        setShowModal(true);
    };

    const handleSubmitRequest = async (e) => {
        e.preventDefault();
        if (!reason.trim()) {
            setErrorMsg('Please enter a valid reason for requesting access.');
            return;
        }

        try {
            setSubmitting(true);
            setErrorMsg('');
            const res = await expensePermissionAPI.raiseRequest(reason.trim(), requestedModule);
            if (res.data?.success) {
                setSuccessMsg(`${requestedModuleLabel} module request submitted successfully! CEO has been notified.`);
                setTimeout(() => {
                    setShowModal(false);
                    fetchStatus();
                }, 1800);
            } else {
                setErrorMsg(res.data?.message || 'Failed to submit request.');
            }
        } catch (err) {
            console.error('Error raising permission request:', err);
            setErrorMsg(err.response?.data?.message || 'Failed to submit request. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <LoadingSpinner message={`Verifying ${requestedModuleLabel.toLowerCase()} module permissions...`} />
            </div>
        );
    }

    if (hasAccess) {
        return children;
    }

    return (
        <div className="min-h-[80vh] flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-slate-50/50">
            <div className="max-w-xl w-full bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden text-center p-8 transition-all duration-300">
                {/* Lock Header Icon */}
                <div className="relative mx-auto w-24 h-24 mb-6 flex items-center justify-center">
                    <div className="absolute inset-0 bg-amber-100 rounded-full animate-ping opacity-25"></div>
                    <div className="relative w-20 h-20 bg-gradient-to-tr from-amber-500 to-orange-400 rounded-2xl flex items-center justify-center shadow-lg shadow-amber-500/30 transform -rotate-3 hover:rotate-0 transition-transform">
                        <Lock className="w-10 h-10 text-white" />
                    </div>
                </div>

                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/60 mb-3">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Restricted Access Module
                </span>

                <h2 className="text-2xl font-bold text-slate-800 tracking-tight mb-2">
                    Request Permission For {requestedModuleLabel}
                </h2>
                
                <p className="text-sm text-slate-600 max-w-md mx-auto mb-6 leading-relaxed">
                    You do not currently have access to the <strong className="text-slate-800">{requestedModuleLabel}</strong> module.
                    Submit a request to get <strong className="text-slate-800">{requestedModuleLabel}</strong> access. Approval is handled by the <strong className="text-slate-800">CEO</strong>.
                </p>

                {/* Status Badges if ticket exists */}
                {requestStatus === 'PENDING' && (
                    <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 mb-6 text-left flex items-start gap-3">
                        <div className="p-2 bg-amber-100 rounded-xl text-amber-700 mt-0.5">
                            <Clock className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="font-semibold text-amber-900 text-sm">Request Pending Approval</span>
                                {ticket?.requestCode && (
                                    <span className="text-xs font-mono bg-amber-200/60 text-amber-800 px-2 py-0.5 rounded-md">
                                        {ticket.requestCode}
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-amber-800/90 mt-1 leading-relaxed">
                                Your permission request for <strong>{requestedModuleLabel}</strong> submitted on{' '}
                                <strong>{new Date(ticket?.createdAt || ticket?.created_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</strong>{' '}
                                is currently awaiting CEO review.
                            </p>
                            {ticket?.reason && (
                                <p className="text-xs text-amber-700/80 italic mt-2 border-t border-amber-200/60 pt-2">
                                    "{ticket.reason}"
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {requestStatus === 'REJECTED' && (
                    <div className="bg-red-50/80 border border-red-200 rounded-2xl p-4 mb-6 text-left flex items-start gap-3">
                        <div className="p-2 bg-red-100 rounded-xl text-red-700 mt-0.5">
                            <XCircle className="w-5 h-5" />
                        </div>
                        <div>
                            <span className="font-semibold text-red-900 text-sm">Request Declined</span>
                            <p className="text-xs text-red-800/90 mt-1 leading-relaxed">
                                Reason: <strong>{ticket?.rejectionReason || 'Access request was not approved.'}</strong>
                            </p>
                            <p className="text-xs text-red-700/80 mt-1">
                                You may submit a new permission request with additional details below.
                            </p>
                        </div>
                    </div>
                )}

                {/* Primary Action Button */}
                {requestStatus !== 'PENDING' ? (
                    <button
                        onClick={handleOpenModal}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-medium rounded-xl shadow-lg shadow-blue-500/25 transition-all duration-200 active:scale-[0.98]"
                    >
                        <KeyRound className="w-5 h-5" />
                        <span>Raise Permission</span>
                    </button>
                ) : (
                    <button
                        onClick={fetchStatus}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-xl transition-all"
                    >
                        <Clock className="w-4 h-4 animate-spin text-amber-600" />
                        <span>Refresh Permission Status</span>
                    </button>
                )}
            </div>

            {/* Permission Form Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 sm:p-8 border border-slate-100 relative overflow-hidden">
                        <div className="flex items-center justify-between mb-5 border-b border-slate-100 pb-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-blue-50 rounded-2xl text-blue-600">
                                    <FileText className="w-6 h-6" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-slate-800">Request {requestedModuleLabel} Access</h3>
                                    <p className="text-xs text-slate-500">Provide details for CEO approval</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setShowModal(false)}
                                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition-colors"
                            >
                                <XCircle className="w-5 h-5" />
                            </button>
                        </div>

                        {errorMsg && (
                            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
                                <XCircle className="w-4 h-4 flex-shrink-0" />
                                <span>{errorMsg}</span>
                            </div>
                        )}

                        {successMsg ? (
                            <div className="py-8 text-center">
                                <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3">
                                    <CheckCircle2 className="w-8 h-8" />
                                </div>
                                <p className="text-emerald-800 font-semibold text-sm">{successMsg}</p>
                            </div>
                        ) : (
                            <form onSubmit={handleSubmitRequest} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                                        Reason for requesting {requestedModuleLabel} access <span className="text-red-500">*</span>
                                    </label>
                                    <textarea
                                        rows={4}
                                        value={reason}
                                        onChange={(e) => setReason(e.target.value)}
                                        placeholder={`Please describe why you need access to the ${requestedModuleLabel} module...`}
                                        className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm text-slate-800 placeholder-slate-400 outline-none transition-all resize-none"
                                        required
                                    />
                                </div>

                                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                                    <button
                                        type="button"
                                        onClick={() => setShowModal(false)}
                                        className="px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                                        disabled={submitting}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={submitting || !reason.trim()}
                                        className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl shadow-md shadow-blue-500/20 transition-all"
                                    >
                                        {submitting ? (
                                            <>
                                                <Clock className="w-4 h-4 animate-spin" />
                                                <span>Submitting...</span>
                                            </>
                                        ) : (
                                            <>
                                                <Send className="w-4 h-4" />
                                                <span>Send Permission Request</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default ExpenseAccessGuard;
