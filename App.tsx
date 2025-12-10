import React, { useState } from 'react';
import { LayoutDashboard, Users, ScanLine, LogOut, Menu, X, History } from 'lucide-react';
import { AppState } from './types';
import { Login } from './components/Login';
import { Dashboard } from './components/Dashboard';
import { GuestManager } from './components/GuestManager';
import { Scanner } from './components/Scanner';
import { ScanHistory } from './components/ScanHistory';

const App: React.FC = () => {
    const [state, setState] = useState<AppState>({
        user: null,
        currentView: 'login'
    });

    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const login = () => setState({ user: 'admin', currentView: 'dashboard' });
    const logout = () => setState({ user: null, currentView: 'login' });

    const NavItem = ({ view, icon: Icon, label }: { view: AppState['currentView'], icon: any, label: string }) => (
        <button
            onClick={() => { setState(s => ({ ...s, currentView: view })); setMobileMenuOpen(false); }}
            className={`flex items-center gap-3 w-full px-4 py-3 rounded-xl transition-all font-medium ${
                state.currentView === view 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' 
                : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900'
            }`}
        >
            <Icon className="w-5 h-5" />
            {label}
        </button>
    );

    if (!state.user) {
        return <Login onLogin={login} />;
    }

    return (
        <div className="min-h-screen bg-[#f8fafc] flex overflow-hidden">
            {/* Sidebar */}
            <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 transform transition-transform duration-200 ease-in-out md:translate-x-0 ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'} md:relative md:flex md:flex-col`}>
                <div className="h-20 flex items-center px-8 border-b border-gray-100">
                    <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center mr-3">
                        <span className="text-white font-bold text-lg">T</span>
                    </div>
                    <span className="text-xl font-bold text-gray-900 tracking-tight">TriPass</span>
                    <button className="ml-auto md:hidden" onClick={() => setMobileMenuOpen(false)}>
                        <X className="w-6 h-6 text-gray-400" />
                    </button>
                </div>
                
                <div className="p-4 space-y-2 flex-grow">
                    <NavItem view="dashboard" icon={LayoutDashboard} label="Tablero" />
                    <NavItem view="guests" icon={Users} label="Invitados" />
                    <NavItem view="scanner" icon={ScanLine} label="Escáner" />
                    <NavItem view="history" icon={History} label="Historial" />
                </div>

                <div className="p-4 border-t border-gray-100">
                    <button 
                        onClick={logout}
                        className="flex items-center gap-3 w-full px-4 py-3 text-red-600 hover:bg-red-50 rounded-xl transition-colors font-medium"
                    >
                        <LogOut className="w-5 h-5" />
                        Cerrar Sesión
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 flex flex-col h-screen overflow-hidden">
                {/* Mobile Header */}
                <header className="h-16 bg-white border-b border-gray-200 flex items-center px-4 md:hidden flex-shrink-0">
                    <button onClick={() => setMobileMenuOpen(true)} className="p-2 text-gray-600">
                        <Menu className="w-6 h-6" />
                    </button>
                    <span className="ml-4 font-bold text-gray-900">TriPass Manager</span>
                </header>

                <div className="flex-1 overflow-auto p-4 md:p-8">
                    <div className="max-w-7xl mx-auto h-full">
                        {state.currentView === 'dashboard' && <Dashboard />}
                        {state.currentView === 'guests' && <GuestManager />}
                        {state.currentView === 'history' && <ScanHistory />}
                        {state.currentView === 'scanner' && (
                            <div className="h-full flex items-center justify-center">
                                <div className="w-full max-w-4xl h-full md:h-auto">
                                    <Scanner />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
};

export default App;