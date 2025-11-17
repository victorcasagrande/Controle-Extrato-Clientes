import React, { useState, useEffect } from 'react';
import { Client, Statement, PendingFile, CollectionStatus, BankAccount } from './types';
import Dashboard from './components/Dashboard';
import FileUpload from './components/FileUpload';
import PendingAllocation from './components/PendingAllocation';
import Header from './components/Header';
import ClientManager from './components/ClientManager';
import { MOCK_CLIENTS, MOCK_STATEMENTS } from './constants';

const App: React.FC = () => {
    const [clients, setClients] = useState<Client[]>(MOCK_CLIENTS);
    const [statements, setStatements] = useState<Statement[]>([]);
    const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
    const [currentView, setCurrentView] = useState<'dashboard' | 'pending' | 'clients'>('dashboard');
    const [currentMonth, setCurrentMonth] = useState(new Date().getMonth()); // 0-indexed, Jan=0
    const [currentYear, setCurrentYear] = useState(new Date().getFullYear());

    useEffect(() => {
        // This effect runs when the clients list or the selected period (month/year) changes.
        // It ensures the statements list is always accurate for the current context.
        const generatedStatements = clients.flatMap(client =>
            client.accounts.map(account => ({
                id: `${client.id}-${account.id}-${currentYear}-${currentMonth}`,
                clientId: client.id,
                bankAccountId: account.id,
                month: currentMonth,
                year: currentYear,
                fileName: '',
                status: CollectionStatus.Pending,
            }))
        );

        // Merge with any pre-existing mock statements for demo purposes
        // This preserves the original app behavior of showing some initial received/overdue items.
        const mergedStatements = [...generatedStatements];
        MOCK_STATEMENTS.forEach(mockStatement => {
            if (mockStatement.year === currentYear && mockStatement.month === currentMonth) {
                const index = mergedStatements.findIndex(s => 
                    s.clientId === mockStatement.clientId &&
                    s.bankAccountId === mockStatement.bankAccountId
                );
                if (index !== -1) {
                    mergedStatements[index] = { ...mergedStatements[index], ...mockStatement };
                }
            }
        });
        setStatements(mergedStatements);
    }, [clients, currentMonth, currentYear]);

    const handleFileUpload = (file: File) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            const content = event.target?.result as string;
            // All files now go to the pending queue for manual allocation
            setPendingFiles(prev => [...prev, { id: Date.now().toString(), file, preview: content.substring(0, 200) }]);
        };
        reader.readAsText(file);
    };

    const handleManualAllocation = (pendingFileId: string, clientId: string, bankAccountId: string) => {
        const fileToAllocate = pendingFiles.find(pf => pf.id === pendingFileId);
        if (fileToAllocate) {
            setStatements(prev => prev.map(stmt => 
                stmt.clientId === clientId && stmt.bankAccountId === bankAccountId && stmt.year === currentYear && stmt.month === currentMonth
                ? { ...stmt, status: CollectionStatus.Received, fileName: fileToAllocate.file.name }
                : stmt
            ));
            setPendingFiles(prev => prev.filter(pf => pf.id !== pendingFileId));
        }
    };
    
    const sendReminders = () => {
        const pendingStatements = statements.filter(s => s.status === CollectionStatus.Pending || s.status === CollectionStatus.Overdue);
        const reminders: { [key: string]: { client: Client, accounts: BankAccount[] } } = {};

        pendingStatements.forEach(stmt => {
            const client = clients.find(c => c.id === stmt.clientId);
            if(client) {
                if(!reminders[client.id]) {
                    reminders[client.id] = { client, accounts: [] };
                }
                const account = client.accounts.find(acc => acc.id === stmt.bankAccountId);
                if (account) {
                    reminders[client.id].accounts.push(account);
                }
            }
        });

        Object.values(reminders).forEach(({client, accounts}) => {
             console.log(`
                --- SIMULANDO E-MAIL ---
                Para: ${client.emails.join(', ')}
                Assunto: Lembrete: Extratos Bancários para ${new Date(currentYear, currentMonth).toLocaleString('pt-BR', { month: 'long' })} ${currentYear}

                Prezado(a) ${client.name},

                Este é um lembrete amigável para nos enviar seus extratos bancários do mês anterior.
                Ainda estamos aguardando os extratos das seguintes contas:
                ${accounts.map(acc => `- ${acc.bankName} (${acc.accountNumber})`).join('\n')}

                Obrigado,
                Controle de Extrato Cliente
                -------------------------
            `);
        });

        alert(`${Object.keys(reminders).length} lembretes enviados. Verifique o console para mais detalhes.`);
    };

    const handleClientUpdate = (updatedClients: Client[]) => {
        setClients(updatedClients);
        // In a real app, you'd likely want to persist this to a backend.
    };

    const renderView = () => {
        switch (currentView) {
            case 'pending':
                return <PendingAllocation files={pendingFiles} clients={clients} onAllocate={handleManualAllocation} />;
            case 'clients':
                return <ClientManager clients={clients} onUpdate={handleClientUpdate} />;
            case 'dashboard':
            default:
                return <Dashboard clients={clients} statements={statements} onSendReminders={sendReminders} />;
        }
    };
    
    const pendingFileCount = pendingFiles.length;
    
    const months = Array.from({ length: 12 }, (_, i) => {
        const monthName = new Date(0, i).toLocaleString('pt-BR', { month: 'long' });
        return monthName.charAt(0).toUpperCase() + monthName.slice(1);
    });
    const years = Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - 5 + i);


    return (
        <div className="min-h-screen bg-gray-50 text-gray-800">
            <Header currentView={currentView} setCurrentView={setCurrentView} pendingFileCount={pendingFileCount} />

            <main className="p-4 sm:p-6 lg:p-8">
                <div className="max-w-7xl mx-auto">
                    <div className="bg-white p-6 rounded-xl shadow-lg mb-6">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900">Status da Coleta de Extratos</h1>
                                <p className="text-sm text-gray-500 mt-1">
                                    Acompanhando extratos para: <span className="font-semibold text-blue-600">{new Date(currentYear, currentMonth).toLocaleString('pt-BR', { month: 'long', year: 'numeric' })}</span>
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <select
                                    value={currentMonth}
                                    onChange={(e) => setCurrentMonth(parseInt(e.target.value, 10))}
                                    className="bg-white border border-gray-300 text-gray-700 px-3 py-1.5 rounded-md hover:bg-gray-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    aria-label="Selecionar mês"
                                >
                                    {months.map((month, index) => (
                                        <option key={index} value={index}>{month}</option>
                                    ))}
                                </select>
                                <select
                                    value={currentYear}
                                    onChange={(e) => setCurrentYear(parseInt(e.target.value, 10))}
                                    className="bg-white border border-gray-300 text-gray-700 px-3 py-1.5 rounded-md hover:bg-gray-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    aria-label="Selecionar ano"
                                >
                                    {years.map(year => (
                                        <option key={year} value={year}>{year}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>

                    {currentView === 'dashboard' && (
                        <FileUpload onFileUpload={handleFileUpload} />
                    )}

                    <div className="mt-6">
                        {renderView()}
                    </div>
                </div>
            </main>
        </div>
    );
};

export default App;