import React, { useState, useRef, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { QRCodeCanvas } from 'qrcode.react';
import { v4 as uuidv4 } from 'uuid';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { Upload, Download, Check, AlertCircle, Loader2, Sparkles, Send, FolderDown, Plus, X, Trash2, FileText, Search, Mail, Calendar, Clock, Type } from 'lucide-react';
import { Guest, ImportRow, Ticket, EventDetails } from '../types';
import { StorageService } from '../services/storage';
import { generateInvitationEmail } from '../services/geminiService';

// Add type definition for jspdf-autotable to avoid build errors
interface jsPDFWithAutoTable extends jsPDF {
    autoTable: (options: any) => jsPDF;
}

export const GuestManager: React.FC = () => {
    const [guests, setGuests] = useState<Guest[]>(StorageService.getGuests());
    const [eventDetails, setEventDetails] = useState<EventDetails>(StorageService.getEventDetails());
    const [uploading, setUploading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    
    // Manual Add State
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [newGuestData, setNewGuestData] = useState({ name: '', account: '', email: '' });
    
    // Local state to store generated drafts before sending
    const [emailDrafts, setEmailDrafts] = useState<Record<string, string>>({});
    const [loadingDrafts, setLoadingDrafts] = useState<Set<string>>(new Set());
    
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Save event details when changed
    useEffect(() => {
        StorageService.saveEventDetails(eventDetails);
    }, [eventDetails]);

    // Filter guests based on search
    const filteredGuests = guests.filter(g => 
        g.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        g.accountNumber.includes(searchTerm) ||
        g.email.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const bstr = evt.target?.result;
                const wb = XLSX.read(bstr, { type: 'binary' });
                const wsname = wb.SheetNames[0];
                const ws = wb.Sheets[wsname];
                const data = XLSX.utils.sheet_to_json<ImportRow>(ws);
                
                processImportData(data);
            } catch (err) {
                console.error("Excel Error", err);
                alert("Error al procesar el archivo Excel.");
            } finally {
                setUploading(false);
            }
        };
        reader.readAsBinaryString(file);
    };

    const createGuestObject = (name: string, account: string | number, email: string): Guest => {
        const guestId = uuidv4();
        // Format: Name|TicketIndex|UUID
        const tickets: Ticket[] = [1, 2, 3].map(idx => ({
            id: `${name.replace(/[^a-zA-Z0-9]/g, '')}|T${idx}|${uuidv4().slice(0,8)}`,
            guestId: guestId,
            index: idx,
            isScanned: false
        }));

        return {
            id: guestId,
            name: name,
            accountNumber: String(account),
            email: email,
            tickets: tickets,
            emailSent: false,
            entryStatus: 'pending',
            scannedCount: 0
        };
    };

    const processImportData = (rows: ImportRow[]) => {
        const newGuests: Guest[] = rows.map(row => 
            createGuestObject(row.Nombre || "Desconocido", row.Cuenta || "", row.Correo || "")
        );

        const currentGuests = StorageService.getGuests();
        const updatedList = [...currentGuests, ...newGuests];
        
        StorageService.saveGuests(updatedList);
        setGuests(updatedList);
        
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handleManualAdd = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newGuestData.name || !newGuestData.account) {
            alert("Nombre y Cuenta son obligatorios");
            return;
        }

        const newGuest = createGuestObject(newGuestData.name, newGuestData.account, newGuestData.email);
        StorageService.addGuest(newGuest);
        
        setGuests(StorageService.getGuests());
        setNewGuestData({ name: '', account: '', email: '' });
        setIsAddModalOpen(false);
    };

    const handleGenerateDraft = async (guestId: string) => {
        const guest = guests.find(g => g.id === guestId);
        if (!guest) return;

        setLoadingDrafts(prev => new Set(prev).add(guestId));
        
        try {
            const emailBody = await generateInvitationEmail(guest, eventDetails.name || "Evento Especial");
            setEmailDrafts(prev => ({...prev, [guestId]: emailBody}));
        } catch (e) {
            console.error(e);
            alert("Error generando borrador");
        } finally {
            setLoadingDrafts(prev => {
                const next = new Set(prev);
                next.delete(guestId);
                return next;
            });
        }
    };

    // Helper: Creates a composite image with Text + QR
    const generateTicketImage = (canvasId: string, filename: string, guestName: string, ticketIndex: number) => {
        const qrCanvas = document.getElementById(canvasId) as HTMLCanvasElement;
        if (!qrCanvas) return;

        // Create a new canvas to draw the ticket
        const ctx = document.createElement('canvas');
        const context = ctx.getContext('2d');
        if (!context) return;

        // Dimensions
        const qrSize = qrCanvas.width; // Should be 256 based on component prop
        const headerHeight = 80;
        const footerHeight = 100;
        const padding = 20;
        const width = qrSize + (padding * 2);
        const height = headerHeight + qrSize + footerHeight;

        ctx.width = width;
        ctx.height = height;

        // Background
        context.fillStyle = '#FFFFFF';
        context.fillRect(0, 0, width, height);

        // --- Header (Event Name) ---
        context.fillStyle = '#4F46E5'; // Indigo 600
        context.font = 'bold 24px Arial';
        context.textAlign = 'center';
        context.fillText(eventDetails.name || 'Evento', width / 2, 45);

        // --- Date & Time ---
        context.fillStyle = '#6B7280'; // Gray 500
        context.font = '16px Arial';
        const dateTimeStr = `${eventDetails.date || ''}  ${eventDetails.time || ''}`;
        context.fillText(dateTimeStr, width / 2, 70);

        // --- QR Code ---
        context.drawImage(qrCanvas, padding, headerHeight);

        // --- Footer (Guest Name & Ticket #) ---
        context.fillStyle = '#111827'; // Gray 900
        context.font = 'bold 18px Arial';
        context.fillText(guestName, width / 2, headerHeight + qrSize + 35);

        context.fillStyle = '#4B5563'; // Gray 600
        context.font = '14px Arial';
        context.fillText(`Boleto #${ticketIndex}`, width / 2, headerHeight + qrSize + 60);
        
        context.fillStyle = '#9CA3AF'; // Gray 400
        context.font = 'italic 12px Arial';
        context.fillText('Presentar en entrada', width / 2, headerHeight + qrSize + 85);

        // --- Download ---
        const pngUrl = ctx.toDataURL("image/png");
        const downloadLink = document.createElement("a");
        downloadLink.href = pngUrl;
        downloadLink.download = filename;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
    };

    const handleDownloadBundle = (guest: Guest) => {
        // Enforce generation first
        if (!emailDrafts[guest.id]) {
            alert("Por favor genera el kit primero.");
            return;
        }

        guest.tickets.forEach((ticket, index) => {
            // Stagger downloads to prevent browser blocking
            setTimeout(() => {
                const cleanName = guest.name.replace(/[^a-zA-Z0-9]/g, '_');
                generateTicketImage(
                    `qr-canvas-${ticket.id}`, 
                    `${cleanName}_Boleto_${index + 1}.png`,
                    guest.name,
                    index + 1
                );
            }, index * 500);
        });
    };

    const handleSendEmail = (guestId: string) => {
        const guest = guests.find(g => g.id === guestId);
        const bodyText = emailDrafts[guestId];

        if (!guest) return;
        if (!bodyText) {
            alert("Debes generar el contenido del correo primero.");
            return;
        }
        
        // 2. Construct Gmail Link
        const subject = encodeURIComponent(`Boletos: ${guest.name} - ${eventDetails.name || 'Tech Gala'}`);
        const note = `\n\n[SISTEMA: Recuerda adjuntar manualmente los 3 códigos QR que descargaste.]`;
        const body = encodeURIComponent(bodyText + note);
        
        const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${guest.email}&su=${subject}&body=${body}`;
        
        // 3. Open Gmail
        window.open(gmailUrl, '_blank');
        
        // Mark as sent
        const updated = guests.map(g => g.id === guestId ? { ...g, emailSent: true } : g);
        setGuests(updated);
        StorageService.saveGuests(updated);
    };

    const clearData = () => {
        if(window.confirm("¡ATENCIÓN! ¿Estás seguro de eliminar TODOS los registros?\n\nEsta acción borrará permanentemente toda la lista de invitados y sus estados de acceso. No se puede deshacer.")) {
            StorageService.clearData();
            setGuests([]);
            setEmailDrafts({});
        }
    };

    const generatePDFReport = () => {
        const doc = new jsPDF() as jsPDFWithAutoTable;
        
        doc.setFontSize(20);
        doc.setTextColor(79, 70, 229); // Indigo
        doc.text(`Reporte - ${eventDetails.name}`, 14, 22);
        
        doc.setFontSize(10);
        doc.setTextColor(100);
        doc.text(`Generado el: ${new Date().toLocaleString()}`, 14, 30);
        
        const tableColumn = ["Nombre", "Cuenta", "Boleto 1", "Boleto 2", "Boleto 3", "Estado"];
        const tableRows: any[] = [];

        guests.forEach(guest => {
            const t1 = guest.tickets[0].isScanned ? "OK" : "-";
            const t2 = guest.tickets[1].isScanned ? "OK" : "-";
            const t3 = guest.tickets[2].isScanned ? "OK" : "-";
            
            const entryText = guest.scannedCount === 3 ? "COMPLETO" : guest.scannedCount > 0 ? "PARCIAL" : "PENDIENTE";
            
            const rowData = [
                guest.name,
                guest.accountNumber,
                t1,
                t2,
                t3,
                entryText
            ];
            tableRows.push(rowData);
        });

        doc.autoTable({
            startY: 35,
            head: [tableColumn],
            body: tableRows,
            theme: 'grid',
            headStyles: { fillColor: [79, 70, 229], halign: 'center' },
            bodyStyles: { halign: 'center' },
            columnStyles: { 0: { halign: 'left' } } // Name left aligned
        });

        doc.save(`Reporte_Asistencia_${new Date().toISOString().slice(0,10)}.pdf`);
    };

    return (
        <div className="space-y-6 h-full flex flex-col">
            
            {/* Event Details Settings - New Section */}
            <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-xl flex flex-col md:flex-row gap-4 items-end md:items-center justify-between">
                <div className="flex-grow grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
                    <div>
                        <label className="text-xs font-semibold text-indigo-800 mb-1 flex items-center gap-1">
                            <Type className="w-3 h-3" /> Nombre del Evento
                        </label>
                        <input 
                            type="text"
                            className="w-full px-3 py-2 text-sm border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="Ej. Gala Anual 2024"
                            value={eventDetails.name}
                            onChange={(e) => setEventDetails({...eventDetails, name: e.target.value})}
                        />
                    </div>
                    <div>
                        <label className="text-xs font-semibold text-indigo-800 mb-1 flex items-center gap-1">
                            <Calendar className="w-3 h-3" /> Fecha
                        </label>
                        <input 
                            type="date"
                            className="w-full px-3 py-2 text-sm border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            value={eventDetails.date}
                            onChange={(e) => setEventDetails({...eventDetails, date: e.target.value})}
                        />
                    </div>
                    <div>
                        <label className="text-xs font-semibold text-indigo-800 mb-1 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Horario
                        </label>
                        <input 
                            type="time"
                            className="w-full px-3 py-2 text-sm border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            value={eventDetails.time}
                            onChange={(e) => setEventDetails({...eventDetails, time: e.target.value})}
                        />
                    </div>
                </div>
                <div className="text-xs text-indigo-400 w-full md:w-auto text-right italic">
                    Estos datos aparecerán en los boletos.
                </div>
            </div>

            {/* Header Controls */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">Gestión de Invitados</h2>
                    <p className="text-gray-500 text-sm">Administra la lista, genera QRs y envía invitaciones.</p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
                    {/* Search Bar */}
                    <div className="relative flex-grow sm:flex-grow-0">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                        <input 
                            type="text" 
                            placeholder="Buscar invitado..." 
                            className="w-full sm:w-64 pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <button 
                            onClick={generatePDFReport} 
                            disabled={guests.length === 0} 
                            className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg text-sm font-bold transition-colors disabled:opacity-50"
                        >
                            <FileText className="w-4 h-4" />
                            PDF Reporte
                        </button>

                        <button 
                            onClick={clearData} 
                            className="flex items-center gap-2 px-4 py-2 text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg text-sm font-medium transition-colors"
                        >
                            <Trash2 className="w-4 h-4" />
                        </button>
                        
                        <label className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 px-4 py-2 rounded-lg cursor-pointer transition-colors text-sm font-medium">
                            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                            <span>Importar</span>
                            <input 
                                type="file" 
                                accept=".xlsx, .xls" 
                                onChange={handleFileUpload} 
                                className="hidden" 
                                ref={fileInputRef}
                            />
                        </label>

                        <button 
                            onClick={() => setIsAddModalOpen(true)}
                            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg transition-colors text-sm font-medium shadow-sm"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Nuevo</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Hidden QR Container for Canvas Generation */}
            <div style={{ position: 'absolute', left: '-9999px', visibility: 'hidden' }}>
                {guests.map((guest) => 
                    guest.tickets.map((ticket) => (
                        <QRCodeCanvas 
                            key={ticket.id}
                            id={`qr-canvas-${ticket.id}`}
                            value={ticket.id} 
                            size={256} 
                            level="H"
                            includeMargin={true}
                        />
                    ))
                )}
            </div>

            {/* Table View */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex-grow flex flex-col">
                <div className="overflow-x-auto flex-grow">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 font-medium">
                            <tr>
                                <th className="px-6 py-4">Invitado</th>
                                <th className="px-6 py-4">Contacto</th>
                                <th className="px-6 py-4 text-center">Boletos Usados</th>
                                <th className="px-6 py-4 text-center">Estado Kit</th>
                                <th className="px-6 py-4 text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredGuests.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-gray-400">
                                        <div className="flex flex-col items-center gap-2">
                                            {guests.length === 0 ? <Download className="w-8 h-8 opacity-50" /> : <Search className="w-8 h-8 opacity-50" />}
                                            <p>{guests.length === 0 ? "Importa invitados para comenzar." : "No se encontraron resultados."}</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredGuests.map((guest) => {
                                    const hasDraft = !!emailDrafts[guest.id];
                                    const isGenerating = loadingDrafts.has(guest.id);
                                    
                                    return (
                                        <tr key={guest.id} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="font-bold text-gray-900">{guest.name}</div>
                                                <div className="text-xs text-gray-400 font-mono">{guest.id.slice(0,8)}</div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2 text-gray-600">
                                                    <Mail className="w-3 h-3" /> {guest.email}
                                                </div>
                                                <div className="text-xs text-gray-400 mt-0.5">ID: {guest.accountNumber}</div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex justify-center gap-1">
                                                    {guest.tickets.map((t, idx) => (
                                                        <div 
                                                            key={t.id}
                                                            title={`Boleto ${idx+1}: ${t.isScanned ? 'Usado' : 'Disponible'}`}
                                                            className={`w-6 h-6 rounded flex items-center justify-center text-xs font-medium border ${
                                                                t.isScanned 
                                                                ? 'bg-green-100 text-green-700 border-green-200' 
                                                                : 'bg-gray-100 text-gray-400 border-gray-200'
                                                            }`}
                                                        >
                                                            {idx + 1}
                                                        </div>
                                                    ))}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                {guest.emailSent ? (
                                                     <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-100">
                                                        <Check className="w-3 h-3" /> Enviado
                                                     </span>
                                                ) : hasDraft ? (
                                                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
                                                        <Check className="w-3 h-3" /> Listo
                                                     </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-500 border border-gray-200">
                                                        Pendiente
                                                     </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex justify-end gap-2">
                                                    {!hasDraft ? (
                                                        <button 
                                                            onClick={() => handleGenerateDraft(guest.id)}
                                                            disabled={isGenerating}
                                                            className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md text-xs font-medium transition-colors shadow-sm disabled:opacity-70"
                                                        >
                                                            {isGenerating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                                                            Preparar Kit
                                                        </button>
                                                    ) : (
                                                        <>
                                                            <button 
                                                                onClick={() => handleDownloadBundle(guest)}
                                                                className="flex items-center gap-1 px-3 py-1.5 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-md text-xs font-medium transition-colors"
                                                                title="Descargar las 3 imágenes QR"
                                                            >
                                                                <FolderDown className="w-3 h-3" />
                                                                Descargar
                                                            </button>
                                                            <button 
                                                                onClick={() => handleSendEmail(guest.id)}
                                                                disabled={guest.emailSent}
                                                                className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors border ${
                                                                    guest.emailSent 
                                                                    ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                                                                    : 'bg-green-600 hover:bg-green-700 text-white border-transparent shadow-sm'
                                                                }`}
                                                            >
                                                                <Send className="w-3 h-3" />
                                                                Enviar
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Manual Add Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="bg-indigo-600 px-6 py-4 flex justify-between items-center">
                            <h3 className="text-lg font-bold text-white">Agregar Invitado</h3>
                            <button onClick={() => setIsAddModalOpen(false)} className="text-white/80 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleManualAdd} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre Completo *</label>
                                <input 
                                    type="text" 
                                    required
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                    value={newGuestData.name}
                                    onChange={(e) => setNewGuestData({...newGuestData, name: e.target.value})}
                                    placeholder="Ej. Juan Pérez"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Número de Cuenta/ID *</label>
                                <input 
                                    type="text" 
                                    required
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                    value={newGuestData.account}
                                    onChange={(e) => setNewGuestData({...newGuestData, account: e.target.value})}
                                    placeholder="Ej. 315200200"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Correo Electrónico</label>
                                <input 
                                    type="email" 
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                    value={newGuestData.email}
                                    onChange={(e) => setNewGuestData({...newGuestData, email: e.target.value})}
                                    placeholder="ejemplo@correo.com"
                                />
                            </div>
                            
                            <div className="pt-2 flex justify-end gap-2">
                                <button 
                                    type="button" 
                                    onClick={() => setIsAddModalOpen(false)}
                                    className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg font-medium text-sm"
                                >
                                    Cancelar
                                </button>
                                <button 
                                    type="submit" 
                                    className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium text-sm shadow-sm"
                                >
                                    Guardar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};