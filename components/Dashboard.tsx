import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Users, TicketCheck, Percent, Sparkles, Loader2 } from 'lucide-react';
import { Guest } from '../types';
import { StorageService } from '../services/storage';
import { generateEventReport } from '../services/geminiService';

const StatCard: React.FC<{ title: string, value: string | number, icon: React.ReactNode, color: string }> = ({ title, value, icon, color }) => (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <div className="flex items-center justify-between mb-4">
            <div className={`p-3 rounded-lg ${color} bg-opacity-10`}>
                <div className={`text-${color.split('-')[1]}-600`}>{icon}</div>
            </div>
        </div>
        <h3 className="text-gray-500 text-sm font-medium">{title}</h3>
        <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
    </div>
);

export const Dashboard: React.FC = () => {
    const [guests, setGuests] = useState<Guest[]>([]);
    const [report, setReport] = useState<string | null>(null);
    const [loadingReport, setLoadingReport] = useState(false);

    useEffect(() => {
        const data = StorageService.getGuests();
        setGuests(data);
    }, []);

    const totalGuests = guests.length;
    const fullyAdmitted = guests.filter(g => g.entryStatus === 'admitted').length;
    const partialEntry = guests.filter(g => g.entryStatus === 'partial').length;
    const notArrived = totalGuests - fullyAdmitted - partialEntry;

    const chartData = [
        { name: 'Admitidos', value: fullyAdmitted },
        { name: 'Parcial', value: partialEntry },
        { name: 'Pendientes', value: notArrived },
    ];
    
    const COLORS = ['#10b981', '#f59e0b', '#ef4444'];

    const handleGenerateReport = async () => {
        setLoadingReport(true);
        const result = await generateEventReport(guests);
        setReport(result);
        setLoadingReport(false);
    };

    return (
        <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-800">Resumen del Evento</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatCard 
                    title="Total Registrados" 
                    value={totalGuests} 
                    icon={<Users className="w-6 h-6 text-indigo-600" />} 
                    color="bg-indigo-600"
                />
                <StatCard 
                    title="Acceso Completo" 
                    value={fullyAdmitted} 
                    icon={<TicketCheck className="w-6 h-6 text-green-600" />} 
                    color="bg-green-600"
                />
                <StatCard 
                    title="Tasa de Asistencia" 
                    value={`${totalGuests > 0 ? Math.round((fullyAdmitted / totalGuests) * 100) : 0}%`} 
                    icon={<Percent className="w-6 h-6 text-blue-600" />} 
                    color="bg-blue-600"
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                    <h3 className="text-lg font-semibold mb-6">Estado de Asistencia</h3>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={chartData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={80}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {chartData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="flex justify-center gap-4 mt-4">
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                            <div className="w-3 h-3 rounded-full bg-green-500"></div> Admitidos
                        </div>
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                            <div className="w-3 h-3 rounded-full bg-amber-500"></div> Parcial
                        </div>
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                            <div className="w-3 h-3 rounded-full bg-red-500"></div> Pendientes
                        </div>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex flex-col">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-lg font-semibold flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-purple-500" />
                            Reporte IA
                        </h3>
                        <button 
                            onClick={handleGenerateReport}
                            disabled={loadingReport || guests.length === 0}
                            className="text-xs bg-purple-50 text-purple-700 hover:bg-purple-100 px-3 py-1 rounded-full font-medium transition-colors"
                        >
                            {loadingReport ? 'Analizando...' : 'Generar Análisis'}
                        </button>
                    </div>
                    
                    <div className="flex-grow bg-gray-50 rounded-lg p-4 border border-gray-100 overflow-y-auto">
                        {loadingReport ? (
                            <div className="flex flex-col items-center justify-center h-full text-gray-400">
                                <Loader2 className="w-8 h-8 animate-spin mb-2" />
                                <p className="text-sm">Gemini está analizando los datos...</p>
                            </div>
                        ) : report ? (
                            <div className="prose prose-sm text-gray-700">
                                <p className="whitespace-pre-line leading-relaxed">{report}</p>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full text-gray-400">
                                <p className="text-sm text-center">Clic en "Generar Análisis" para obtener un resumen del evento por IA.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};