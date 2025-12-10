import React, { useState, useRef, useEffect } from 'react';
import { Scanner as QRScanner } from '@yudiel/react-qr-scanner';
import { Scan, AlertCircle, CheckCircle, Ticket, XCircle, RefreshCw, ArrowRight } from 'lucide-react';
import { StorageService } from '../services/storage';
import { Guest } from '../types';

export const Scanner: React.FC = () => {
    const [scannedData, setScannedData] = useState<string | null>(null);
    const [lastScannedGuest, setLastScannedGuest] = useState<Guest | null>(null);
    const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info', text: string } | null>(null);
    const [paused, setPaused] = useState(false);
    
    // Ref to prevent race conditions (double scans)
    const isProcessing = useRef(false);

    // Audio for feedback
    const successAudio = useRef<HTMLAudioElement | null>(null);
    const errorAudio = useRef<HTMLAudioElement | null>(null);

    useEffect(() => {
        successAudio.current = new Audio('https://assets.mixkit.co/sfx/preview/mixkit-software-interface-start-2574.mp3');
        errorAudio.current = new Audio('https://assets.mixkit.co/sfx/preview/mixkit-wrong-answer-fail-notification-946.mp3');
    }, []);

    const playSound = (type: 'success' | 'error') => {
        if (type === 'success' && successAudio.current) successAudio.current.play().catch(() => {});
        if (type === 'error' && errorAudio.current) errorAudio.current.play().catch(() => {});
    };

    const handleScan = (result: any) => {
        if (paused || isProcessing.current) return;

        const rawValue = result?.[0]?.rawValue;
        if (!rawValue || rawValue === scannedData) return;

        isProcessing.current = true;
        setScannedData(rawValue);
        processScan(rawValue);
    };

    const processScan = (code: string) => {
        setPaused(true);
        const findResult = StorageService.findTicket(code);

        if (!findResult) {
            playSound('error');
            setMessage({ type: 'error', text: 'Código QR Inválido. No encontrado en el sistema.' });
            setLastScannedGuest(null);
            setTimeout(() => { if(message?.type === 'error') resumeScanning(); }, 3000);
            return;
        }

        const { guest, ticket } = findResult;

        // Check if ticket specifically is already used
        if (ticket.isScanned) {
             playSound('error');
             setMessage({ type: 'error', text: `Este ticket (#${ticket.index}) ya fue usado.` });
             setLastScannedGuest(guest); 
             setTimeout(() => { if(message?.type === 'error') resumeScanning(); }, 3000);
             return;
        }

        // Valid scan logic
        playSound('success');
        
        // Update DB
        const updatedGuest = StorageService.updateGuestTicket(guest.id, ticket.id);
        
        if (updatedGuest) {
            setLastScannedGuest(updatedGuest);
            
            const scannedCount = updatedGuest.tickets.filter(t => t.isScanned).length;
            const remaining = 3 - scannedCount;
            
            if (scannedCount === 3) {
                 setMessage({ type: 'success', text: `¡ACCESO COMPLETADO! ${updatedGuest.name} (3/3)` });
                 setTimeout(() => { if(message?.type === 'success') resumeScanning(); }, 2500);
            } else {
                 setMessage({ type: 'success', text: `Acceso Permitido. Ticket #${ticket.index} registrado. Faltan ${remaining}.` });
                 setTimeout(() => { if(message?.type === 'success') resumeScanning(); }, 2000);
            }
        }
    };

    const resumeScanning = () => {
        isProcessing.current = false;
        setPaused(false);
        setScannedData(null);
        setMessage(null);
    };

    return (
        <div className="flex flex-col h-full bg-slate-900 text-white p-4 rounded-xl shadow-2xl">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold flex items-center gap-2">
                    <Scan className="w-6 h-6 text-blue-400" /> 
                    Validador Universal
                </h2>
                <div className="text-xs text-slate-400 bg-slate-800 px-3 py-1 rounded-full">
                   Modo: Multi-Invitado
                </div>
            </div>

            {/* Scanner Viewport */}
            <div className="relative aspect-square w-full max-w-sm mx-auto bg-black rounded-lg overflow-hidden border-2 border-slate-700">
                <QRScanner 
                    onScan={handleScan}
                    allowMultiple={true}
                    scanDelay={500}
                    styles={{ container: { width: '100%', height: '100%' } }}
                />
                
                {/* Overlay UI */}
                {!message && (
                    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4">
                        <div className="w-full h-1 bg-blue-500/50 rounded-full animate-pulse shadow-[0_0_10px_#3b82f6]" />
                        <div className="text-center text-xs text-white/70 bg-black/50 p-1 rounded backdrop-blur-sm">
                            Listo para escanear cualquier ticket
                        </div>
                    </div>
                )}

                {/* Message Overlay */}
                {message && (
                    <div className={`absolute inset-0 z-10 flex flex-col items-center justify-center p-6 bg-black/90 backdrop-blur-md transition-all`}>
                        <div className="text-center mb-6">
                            {message.type === 'success' && <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-2 animate-bounce" />}
                            {message.type === 'error' && <XCircle className="w-16 h-16 text-red-500 mx-auto mb-2" />}
                            <p className={`text-lg font-bold ${message.type === 'error' ? 'text-red-400' : 'text-white'}`}>
                                {message.text}
                            </p>
                        </div>
                        
                        <button 
                            onClick={resumeScanning}
                            className="bg-slate-700 hover:bg-slate-600 text-white px-6 py-3 rounded-full font-bold flex items-center gap-2 transition-colors"
                        >
                            <ArrowRight className="w-4 h-4" /> Continuar Escaneando
                        </button>
                    </div>
                )}
            </div>

            {/* Status Panel (Last Scanned) */}
            <div className="mt-6 bg-slate-800 rounded-lg p-4">
                {lastScannedGuest ? (
                    <div>
                        <div className="flex justify-between items-end mb-2">
                            <div>
                                <span className="text-xs text-slate-500 uppercase tracking-wider">Último escaneo</span>
                                <h3 className="text-lg font-semibold">{lastScannedGuest.name}</h3>
                                <p className="text-sm text-slate-400">Cuenta: {lastScannedGuest.accountNumber}</p>
                            </div>
                            <div className={`px-3 py-1 rounded-full text-sm font-bold ${lastScannedGuest.scannedCount === 3 ? 'bg-green-500/20 text-green-400' : 'bg-blue-500/20 text-blue-400'}`}>
                                {lastScannedGuest.scannedCount}/3 Usados
                            </div>
                        </div>
                        
                        <div className="flex gap-2 mt-4">
                            {[0, 1, 2].map((idx) => {
                                const isVerified = lastScannedGuest.tickets[idx]?.isScanned;
                                return (
                                    <div key={idx} className={`flex-1 h-12 rounded flex items-center justify-center border ${isVerified ? 'bg-green-500/20 border-green-500 text-green-500' : 'bg-slate-700 border-slate-600 text-slate-500 opacity-50'}`}>
                                        <Ticket className="w-5 h-5" />
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                    <div className="text-center py-4 text-slate-500 flex flex-col items-center">
                        <Scan className="w-8 h-8 mb-2 opacity-50" />
                        <p>Esperando ticket...</p>
                        <p className="text-xs mt-1">Acerca un código QR a la cámara</p>
                    </div>
                )}
            </div>
        </div>
    );
};