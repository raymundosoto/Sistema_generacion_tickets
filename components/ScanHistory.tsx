import React, { useEffect, useState } from 'react';
import { Clock, Search, Ticket, User, Calendar, FileText } from 'lucide-react';
import { Guest } from '../types';
import { StorageService } from '../services/storage';

export const ScanHistory: React.FC = () => {
    const [logs, setLogs] = useState<any[]>([]);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        const guests = StorageService.getGuests();
        // Flatten guests into a list of scanned tickets
        const scannedTickets = guests.flatMap(guest => 
            guest.tickets
                .filter(t => t.isScanned && t.scannedAt)
                .map(t => ({
                    id: t.id,
                    guestName: guest.name,
                    accountNumber: guest.accountNumber,
                    ticketIndex: t.index,
                    scannedAt: t.scannedAt
                }))
        );

        // Sort by date descending (newest first)
        scannedTickets.sort((a, b) => {
            return new Date(b.scannedAt!).getTime() - new Date(a.scannedAt!).getTime();
        });

        setLogs(scannedTickets);
    }, []);

    const filteredLogs = logs.filter(log => 
        log.guestName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.accountNumber.includes(searchTerm)
    );

    const formatDate = (dateString?: string) => {
        if (!dateString) return '-';
        return new Date(dateString).toLocaleDateString('es-ES', {
            day: '2-digit', month: '2-digit', year: 'numeric'
        });
    };

    const formatTime = (dateString?: string) => {
        if (!dateString) return '-';
        return new Date(dateString).toLocaleTimeString('es-ES', {
            hour: '2-digit', minute: '2-digit', second: '2-digit'
        });
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">Historial de Accesos</h2>
                    <p className="text-gray-500">Registro cronológico de todos los tickets escaneados en puerta.</p>
                </div>
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                    <input 
                        type="text" 
                        placeholder="Buscar por nombre o cuenta..." 
                        className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none w-64"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 font-medium">
                            <tr>
                                <th className="px-6 py-4">Hora</th>
                                <th className="px-6 py-4">Fecha</th>
                                <th className="px-6 py-4">Invitado</th>
                                <th className="px-6 py-4">Cuenta</th>
                                <th className="px-6 py-4">Ticket</th>
                                <th className="px-6 py-4">Estado</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredLogs.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-6 py-12 text-center text-gray-400">
                                        <div className="flex flex-col items-center gap-2">
                                            <FileText className="w-8 h-8 opacity-50" />
                                            <p>No se encontraron registros de acceso.</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredLogs.map((log) => (
                                    <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-6 py-4 font-mono text-indigo-600 font-medium">
                                            <div className="flex items-center gap-2">
                                                <Clock className="w-4 h-4 text-gray-400" />
                                                {formatTime(log.scannedAt)}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-gray-600">
                                            <div className="flex items-center gap-2">
                                                <Calendar className="w-4 h-4 text-gray-400" />
                                                {formatDate(log.scannedAt)}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 font-medium text-gray-900">
                                            <div className="flex items-center gap-2">
                                                <User className="w-4 h-4 text-gray-400" />
                                                {log.guestName}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-gray-500 font-mono">
                                            {log.accountNumber}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                                                log.ticketIndex === 3 ? 'bg-indigo-50 text-indigo-700 border-indigo-100' : 'bg-blue-50 text-blue-700 border-blue-100'
                                            }`}>
                                                <Ticket className="w-3 h-3" />
                                                Boleto #{log.ticketIndex}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                                Validado
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};