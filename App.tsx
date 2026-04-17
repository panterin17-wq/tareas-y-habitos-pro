
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useStore, AppProvider } from './store';
import { Calendar, momentLocalizer } from 'react-big-calendar';
import moment from 'moment';
import 'moment/locale/es.js';

import { 
    LayoutDashboard, 
    CheckSquare, 
    Trophy, 
    User as UserIcon, 
    Settings, 
    Plus, 
    LogOut,
    Crown,
    Briefcase, Heart, BookOpen, Activity, Apple, DollarSign, Home as HomeIcon, Sprout,
    Clock,
    Calendar as CalendarIcon,
    Wallet,
    Mail,
    Headphones,
    Music,
    Youtube,
    ExternalLink,
    PlayCircle,
    Users,
    Target,
    Zap,
    Lock,
    Camera,
    ShieldAlert,
    Ban,
    CheckCircle,
    Bell,
    XCircle,
    Check,
    Database,
    Download,
    Upload,
    Trash2,
    RefreshCw
} from 'lucide-react';
import { Category, Priority, Frequency, UserRole, MembershipTier, NotificationType, Task, GroupType, Group, AccessStatus, ADMIN_EMAIL, MemberStatus } from './types';
import { Button, Card, Input, Select, Modal, Badge } from './components/UI';
import { AICoachModal } from './components/AICoachModal';
import { motivateUser, getCategoryWisdom } from './services/geminiService';

// Configure moment for the calendar
moment.locale('es');

// --- Data: Category Resources (Mood Boosters) ---
const CATEGORY_RESOURCES: Record<Category, { title: string, icon: any, links: { name: string, url: string, type: 'spotify' | 'youtube' | 'web' }[] }> = {
    [Category.SPORTS]: {
        title: "Energía & Ritmo",
        icon: Activity,
        links: [
            { name: "Workout Hits (Spotify)", url: "https://open.spotify.com/playlist/37i9dQZF1DX76Wlfdnj7AP", type: 'spotify' },
            { name: "Música para Correr", url: "https://www.youtube.com/results?search_query=running+music+motivation", type: 'youtube' },
            { name: "Podcast: Fitness Revolucionario", url: "https://fitnessrevolucionario.com/podcast/", type: 'web' }
        ]
    },
    [Category.WORK]: {
        title: "Modo Enfoque Profundo",
        icon: Briefcase,
        links: [
            { name: "Deep Focus Playlist", url: "https://open.spotify.com/playlist/37i9dQZF1DWZeKCadgRdKQ", type: 'spotify' },
            { name: "Técnica Pomodoro (Timer)", url: "https://pomofocus.io/", type: 'web' },
            { name: "Ruido Blanco (Oficina)", url: "https://www.youtube.com/watch?v=2Z7g9B5xNls", type: 'youtube' }
        ]
    },
    [Category.EDUCATION]: {
        title: "Zona de Estudio",
        icon: BookOpen,
        links: [
            { name: "Lofi Hip Hop Radio", url: "https://www.youtube.com/watch?v=jfKfPfyJRdk", type: 'youtube' },
            { name: "Música Clásica para Leer", url: "https://open.spotify.com/playlist/37i9dQZF1DWWEJlAGA9gs0", type: 'spotify' },
            { name: "Khan Academy", url: "https://es.khanacademy.org/", type: 'web' }
        ]
    },
    [Category.NUTRITION]: {
        title: "Cocina & Salud",
        icon: Apple,
        links: [
            { name: "Podcast: Radio Fitness", url: "https://open.spotify.com/genre/podcasts-web", type: 'spotify' },
            { name: "Recetas Saludables 15min", url: "https://www.youtube.com/results?search_query=recetas+saludables+15+minutos", type: 'youtube' }
        ]
    },
    [Category.EMOTIONAL]: {
        title: "Paz Interior",
        icon: Heart,
        links: [
            { name: "Meditación Guiada 10min", url: "https://www.youtube.com/results?search_query=meditacion+guiada+10+minutos", type: 'youtube' },
            { name: "Sonidos de Lluvia", url: "https://open.spotify.com/playlist/37i9dQZF1DX8ymr6UES7ae", type: 'spotify' }
        ]
    },
    [Category.HOME]: {
        title: "Hogar Feliz",
        icon: HomeIcon,
        links: [
            { name: "Limpieza con Ritmo", url: "https://open.spotify.com/playlist/37i9dQZF1DX1tW4GkYCEx7", type: 'spotify' },
            { name: "Audiolibros (Audible)", url: "https://www.audible.com/", type: 'web' }
        ]
    },
    [Category.FINANCE]: {
        title: "Finanzas Claras",
        icon: DollarSign,
        links: [
            { name: "Podcast: Neurona Financiera", url: "https://neuronafinanciera.com/", type: 'web' },
            { name: "Jazz Suave de Fondo", url: "https://www.youtube.com/watch?v=Dx5qFachd3A", type: 'youtube' }
        ]
    },
    [Category.GROWTH]: {
        title: "Crecimiento Personal",
        icon: Sprout,
        links: [
            { name: "TED Talks (Motivación)", url: "https://www.youtube.com/user/TEDtalksDirector", type: 'youtube' },
            { name: "Podcast: Libros para Emprendedores", url: "https://librosaraemprendedores.net/", type: 'web' }
        ]
    },
    [Category.PERSONAL]: {
        title: "Tiempo para Mí",
        icon: UserIcon,
        links: [
            { name: "Top 50 Global", url: "https://open.spotify.com/playlist/37i9dQZEVXbMDoHDwVN2tF", type: 'spotify' },
            { name: "Podcast: Entiende tu Mente", url: "https://open.spotify.com/show/0rOatMAdzQyPvw6tXW7aCj", type: 'spotify' }
        ]
    }
};

const getCategoryDetails = (cat: Category) => {
    switch(cat) {
        case Category.WORK: return { color: 'bg-blue-600', light: 'bg-blue-50', text: 'text-blue-600', icon: Briefcase };
        case Category.PERSONAL: return { color: 'bg-indigo-600', light: 'bg-indigo-50', text: 'text-indigo-600', icon: UserIcon };
        case Category.EDUCATION: return { color: 'bg-yellow-500', light: 'bg-yellow-50', text: 'text-yellow-600', icon: BookOpen };
        case Category.SPORTS: return { color: 'bg-orange-500', light: 'bg-orange-50', text: 'text-orange-600', icon: Activity };
        case Category.NUTRITION: return { color: 'bg-green-500', light: 'bg-green-50', text: 'text-green-600', icon: Apple };
        case Category.FINANCE: return { color: 'bg-emerald-600', light: 'bg-emerald-50', text: 'text-emerald-600', icon: DollarSign };
        case Category.EMOTIONAL: return { color: 'bg-rose-400', light: 'bg-rose-50', text: 'text-rose-600', icon: Heart };
        case Category.HOME: return { color: 'bg-stone-500', light: 'bg-stone-50', text: 'text-stone-600', icon: HomeIcon };
        case Category.GROWTH: return { color: 'bg-purple-500', light: 'bg-purple-50', text: 'text-purple-600', icon: Sprout };
        default: return { color: 'bg-slate-500', light: 'bg-slate-50', text: 'text-slate-600', icon: CheckSquare };
    }
}

const LoginScreen = () => {
  const login = useStore(state => state.login);
  const loading = useStore(state => state.loading);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const validateEmail = (email: string) => {
    const re = /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
    return re.test(String(email).toLowerCase());
  };

  const handleLogin = () => {
      if (!validateEmail(email)) {
          setError('Email inválido.');
          return;
      }
      login(email); // Fallback
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4 font-sans text-slate-100">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-violet-600/20 rounded-full blur-3xl"></div>
          <div className="absolute top-40 -left-20 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl"></div>
      </div>
      
      <div className="relative z-10 w-full max-w-md p-8 space-y-8 bg-slate-900/60 backdrop-blur-xl border border-white/5 shadow-2xl rounded-3xl animate-fade-in">
        <div className="text-center space-y-3">
          <div className="bg-gradient-to-br from-violet-500 to-fuchsia-600 w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-[0_0_30px_rgba(139,92,246,0.3)] rotate-3">
            <CheckSquare className="text-white h-10 w-10 -rotate-3" />
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">Tareas Pro</h1>
          <p className="text-slate-400 text-sm">El futuro de tu productividad</p>
        </div>
        
        <div className="space-y-4">
            <button 
                onClick={() => login()} 
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 bg-white text-slate-900 py-3 rounded-xl font-bold hover:bg-slate-100 transition-colors shadow-md disabled:opacity-50"
            >
                {loading ? <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-slate-900"></div> : 
                <>
                   <svg className="w-5 h-5" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/><path d="M1 1h22v22H1z" fill="none"/></svg>
                   Continuar con Google
                </>}
            </button>
            
            <div className="relative flex items-center py-2">
                <div className="flex-grow border-t border-slate-800"></div>
                <span className="flex-shrink-0 mx-4 text-xs text-slate-600">O usa modo local (Sin nube)</span>
                <div className="flex-grow border-t border-slate-800"></div>
            </div>

            <div>
                <Input 
                    label="Email Local" 
                    placeholder="ejemplo@local.com" 
                    value={email}
                    onChange={(e: any) => { setEmail(e.target.value); if (error) setError(''); }}
                    type="email"
                />
                {error && <p className="text-red-400 text-xs mt-1 text-center font-medium">{error}</p>}
            </div>
            
            <Button className="w-full justify-center bg-slate-800 hover:bg-slate-700 text-white border-0" onClick={handleLogin} disabled={loading}>
                <Mail size={18} /> Entrar en Local
            </Button>
        </div>
      </div>
    </div>
  );
};

const CompanionModal = ({ task, onClose }: { task: Task | null, onClose: () => void }) => {
    if (!task) return null;
    const resource = CATEGORY_RESOURCES[task.category];

    return (
        <Modal isOpen={!!task} onClose={onClose} title={resource.title}>
            <div className="space-y-4">
                <div className="flex items-center gap-3 bg-indigo-50 p-4 rounded-xl border border-indigo-100">
                    <div className="bg-white p-2 rounded-full shadow-sm">
                        <resource.icon className="text-indigo-600" size={24} />
                    </div>
                    <p className="text-sm text-indigo-800">
                        Para acompañar tu actividad de <strong>{task.category}</strong>, aquí tienes algunas sugerencias:
                    </p>
                </div>

                <div className="space-y-2">
                    {resource.links.map((link, idx) => (
                        <a 
                            key={idx} 
                            href={link.url} 
                            target="_blank" 
                            rel="noreferrer"
                            className="flex items-center justify-between p-3 border rounded-xl hover:bg-slate-50 hover:border-indigo-200 transition-all group"
                        >
                            <div className="flex items-center gap-3">
                                {link.type === 'spotify' && <Music className="text-green-500" size={20} />}
                                {link.type === 'youtube' && <Youtube className="text-red-500" size={20} />}
                                {link.type === 'web' && <ExternalLink className="text-blue-500" size={20} />}
                                <span className="font-medium text-slate-700 group-hover:text-indigo-600 transition-colors">{link.name}</span>
                            </div>
                            <PlayCircle className="text-slate-300 group-hover:text-indigo-500" size={20} />
                        </a>
                    ))}
                </div>
            </div>
        </Modal>
    );
};

const TaskList = ({ categoryFilter }: { categoryFilter?: string }) => {
    const { tasks, toggleTask, deleteTask, user } = useStore();
    const [wisdom, setWisdom] = useState('');
    const [companionTask, setCompanionTask] = useState<Task | null>(null);

    useEffect(() => {
        if(categoryFilter) {
            getCategoryWisdom(categoryFilter as Category).then(setWisdom);
        } else {
            setWisdom('');
        }
    }, [categoryFilter]);

    const filtered = categoryFilter 
        ? tasks.filter(t => t.category === categoryFilter)
        : tasks;

    return (
        <div className="space-y-3 pb-20">
            {wisdom && (
                <div className="bg-gradient-to-r from-indigo-50 to-blue-50 p-3 rounded-lg border border-indigo-100 text-sm text-indigo-800 italic flex gap-2 animate-fade-in">
                    <span className="not-italic">💡</span> {wisdom}
                </div>
            )}

            {filtered.length === 0 && (
                <div className="text-center py-10">
                    <div className="inline-block p-4 rounded-full bg-slate-100 mb-3"><CheckSquare className="text-slate-300" size={32} /></div>
                    <p className="text-slate-500">No hay actividades aquí. ¡Crea una!</p>
                </div>
            )}

            {filtered.map(task => {
                const catDetails = getCategoryDetails(task.category);
                const isAssignedToMe = task.assigneeEmail === user?.email && task.createdBy !== user?.email;
                
                return (
                    <div key={task.id} className={`group flex flex-col p-4 bg-white rounded-xl shadow-sm border border-slate-100 hover:border-indigo-100 transition-all ${task.completed ? 'opacity-60 bg-slate-50' : ''}`}>
                        <div className="flex items-start gap-3">
                            <button 
                                onClick={() => toggleTask(task.id)}
                                className={`mt-1 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${task.completed ? 'bg-secondary border-secondary' : 'border-slate-300 hover:border-primary'}`}
                            >
                                {task.completed && <CheckSquare size={14} className="text-white" />}
                            </button>
                            
                            <div className="flex-1">
                                {isAssignedToMe && (
                                    <div className="flex items-center gap-1 text-[10px] text-orange-500 font-bold mb-1">
                                        <Users size={10} /> Asignada por {task.createdBy?.split('@')[0]}
                                    </div>
                                )}
                                <h4 className={`font-medium ${task.completed ? 'line-through text-slate-500' : 'text-slate-800'}`}>{task.title}</h4>
                                <div className="flex flex-wrap items-center gap-2 mt-2">
                                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${catDetails.light} ${catDetails.text}`}>
                                        {task.category}
                                    </span>
                                    {task.startTime && (
                                        <span className="text-xs text-slate-500 flex items-center gap-1">
                                            <Clock size={12} /> {task.startTime} - {task.endTime}
                                        </span>
                                    )}
                                </div>
                                {task.isHabit && (
                                    <div className="mt-2 text-xs text-slate-400 flex justify-between">
                                        <span className="text-orange-500 font-bold flex items-center gap-1">🔥 {task.streak} días</span>
                                        <span>Reto 30 días</span>
                                    </div>
                                )}
                            </div>

                            <div className="flex flex-col items-end gap-2">
                                <span className="text-xs font-bold text-primary">+{task.points} pts</span>
                                <div className="flex gap-2">
                                    <button 
                                        onClick={() => setCompanionTask(task)}
                                        className="p-1.5 text-indigo-400 bg-indigo-50 hover:bg-indigo-100 rounded-full transition-colors"
                                        title="Compañero de Actividad"
                                    >
                                        <Headphones size={14} />
                                    </button>
                                    <button onClick={() => deleteTask(task.id)} className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors">
                                        <LogOut size={14} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            })}
            <CompanionModal task={companionTask} onClose={() => setCompanionTask(null)} />
        </div>
    );
}

const Dashboard = () => {
    const { user, tasks } = useStore();
    const [motivation, setMotivation] = useState('');
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    // Initialize localizer safely
    const localizer = useMemo(() => momentLocalizer(moment), []);
    
    useEffect(() => {
        if(user) {
             motivateUser(user.points, 3).then(setMotivation);
        }
    }, [user]);

    const pendingTasks = tasks.filter(t => !t.completed).length;

    // Helper to map tasks to calendar events with safety checks
    const events = useMemo(() => tasks
        .filter(t => t.startTime && t.endTime)
        .map(t => {
            const start = moment(t.startTime, "HH:mm").toDate();
            let end = moment(t.endTime, "HH:mm").toDate();
            // Ensure end time is at least 5 mins after start time to avoid calendar crashes
            if (end <= start) {
                end = moment(start).add(30, 'minutes').toDate();
            }
            return {
                id: t.id,
                title: t.title,
                start,
                end,
                resource: t,
                allDay: false
            };
        }), [tasks]);

    const handleSelectEvent = (event: any) => {
        setSelectedTask(event.resource);
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <header className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">Hola, {user?.name?.split(' ')[0]} 👋</h2>
                    <p className="text-slate-500 text-sm italic">"{motivation}"</p>
                </div>
                <div className="bg-white p-1 rounded-full shadow-sm border border-slate-100">
                    {user?.avatar && user.avatar.length > 20 ? (
                        <img src={user.avatar} alt="Profile" className="w-10 h-10 rounded-full object-cover border-2 border-indigo-100" />
                    ) : (
                        <div className="w-10 h-10 bg-gradient-to-br from-primary to-purple-500 rounded-full flex items-center justify-center text-white font-bold shadow-inner">
                            {user?.level}
                        </div>
                    )}
                </div>
            </header>

            <div className="grid grid-cols-2 gap-4">
                <Card className="bg-slate-900 text-white border-none relative overflow-hidden">
                    <div className="absolute right-0 top-0 p-4 opacity-10"><Trophy size={60}/></div>
                    <p className="text-slate-400 text-xs font-medium uppercase">Puntos</p>
                    <h3 className="text-3xl font-bold mt-1 text-yellow-400">{user?.points}</h3>
                    <p className="text-xs mt-2">Nivel {user?.level}</p>
                </Card>
                <Card className="bg-white border-l-4 border-primary">
                    <p className="text-slate-500 text-xs font-medium uppercase">Pendientes hoy</p>
                    <h3 className="text-3xl font-bold mt-1 text-slate-800">{pendingTasks}</h3>
                    <p className="text-xs mt-2 text-slate-400">¡Sigue así!</p>
                </Card>
            </div>

            <div>
                <div className="flex justify-between items-center mb-4">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2"><CalendarIcon size={18} className="text-primary"/> Agenda de Hoy</h3>
                </div>
                
                <Card className="p-0 overflow-hidden shadow-md mb-6 border border-indigo-100">
                    <div className="h-[400px]">
                        <Calendar
                            localizer={localizer}
                            events={events}
                            startAccessor="start"
                            endAccessor="end"
                            defaultView="day"
                            views={['day', 'agenda']}
                            onSelectEvent={handleSelectEvent}
                            messages={{
                                next: "Sig.",
                                previous: "Ant.",
                                today: "Hoy",
                                month: "Mes",
                                week: "Semana",
                                day: "Día",
                                agenda: "Agenda",
                                date: "Fecha",
                                time: "Hora",
                                event: "Evento",
                                noEventsInRange: "No hay eventos en este rango.",
                                showMore: (total) => `+ Ver más (${total})`
                            }}
                            className="bg-white"
                        />
                    </div>
                </Card>

                <TaskList categoryFilter="" />
            </div>

            {/* Event Detail Modal */}
            {selectedTask && (
                <Modal isOpen={!!selectedTask} onClose={() => setSelectedTask(null)} title="Detalle de la Tarea">
                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <div className={`${getCategoryDetails(selectedTask.category).color} p-3 rounded-xl text-white`}>
                                <CheckSquare size={24} />
                            </div>
                            <div>
                                <h3 className="font-bold text-lg text-slate-800">{selectedTask.title}</h3>
                                <p className="text-sm text-slate-500">{selectedTask.category} • {selectedTask.priority}</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-sm">
                            <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                                <span className="block text-xs text-slate-400 uppercase font-bold mb-1">Inicio</span>
                                <div className="flex items-center gap-2 text-slate-700 font-medium">
                                    <Clock size={16} className="text-indigo-500" />
                                    {selectedTask.startTime}
                                </div>
                            </div>
                            <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                                <span className="block text-xs text-slate-400 uppercase font-bold mb-1">Fin</span>
                                <div className="flex items-center gap-2 text-slate-700 font-medium">
                                    <Clock size={16} className="text-indigo-500" />
                                    {selectedTask.endTime}
                                </div>
                            </div>
                        </div>
                        <div className="pt-4 border-t flex gap-2">
                             <Button onClick={() => setSelectedTask(null)} className="flex-1" variant="secondary">Cerrar</Button>
                             <Button onClick={() => { /* logic to toggle from here if needed */ setSelectedTask(null); }} className="flex-1">Ir a la lista</Button>
                        </div>
                    </div>
                </Modal>
            )}
        </div>
    )
}

const ProfileAndSettings = () => {
    const { user, updateUser, requestSubscription, updateUserAvatar, exportDatabase, importDatabase, clearDatabase } = useStore();
    const [isProModalOpen, setProModalOpen] = useState(false);
    const [isDbModalOpen, setIsDbModalOpen] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const dbInputRef = useRef<HTMLInputElement>(null);

    const handlePhotoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => updateUserAvatar(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    const handleDbImport = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const text = e.target?.result as string;
                if (importDatabase(text)) {
                    alert('Base de datos restaurada con éxito.');
                } else {
                    alert('Archivo no válido.');
                }
            };
            reader.readAsText(file);
        }
    };

    return (
        <div className="space-y-6 pb-20 animate-fade-in">
            <div className="text-center relative pt-4">
                <div className="w-24 h-24 mx-auto mb-3 relative group">
                    {user?.avatar && user.avatar.length > 20 ? (
                        <img src={user.avatar} alt="Profile" className="w-full h-full rounded-full object-cover border-4 border-indigo-100 shadow-lg" />
                    ) : (
                        <div className="w-full h-full bg-slate-200 rounded-full flex items-center justify-center text-4xl shadow-inner">
                            👤
                        </div>
                    )}
                    <button onClick={() => fileInputRef.current?.click()} className="absolute bottom-0 right-0 bg-primary text-white p-2 rounded-full shadow-lg hover:bg-indigo-700 transition-colors">
                        <Camera size={16} />
                    </button>
                    <input type="file" ref={fileInputRef} onChange={handlePhotoUpload} className="hidden" accept="image/*" />
                </div>
                <h2 className="text-xl font-bold">{user?.name}</h2>
                <p className="text-sm text-slate-500">{user?.email}</p>
                <Badge color="purple" className="mt-2">{user?.membership}</Badge>
            </div>

            <div className="space-y-4">
                <h3 className="font-bold text-slate-800 text-sm uppercase border-b pb-2">Datos del Usuario</h3>
                <Card>
                    <div className="space-y-3">
                        <Input label="Nombre Completo" value={user?.profileData?.fullName || ''} onChange={(e: any) => updateUser({profileData: {...user?.profileData!, fullName: e.target.value}})} />
                        <Input label="Ocupación" value={user?.profileData?.occupation || ''} onChange={(e: any) => updateUser({profileData: {...user?.profileData!, occupation: e.target.value}})} />
                    </div>
                </Card>

                <h3 className="font-bold text-slate-800 text-sm uppercase border-b pb-2 mt-6">Gestión de Base de Datos Local</h3>
                <div className="grid grid-cols-1 gap-2">
                    <button 
                        onClick={() => setIsDbModalOpen(true)}
                        className="flex items-center justify-between w-full p-4 bg-white border border-slate-200 rounded-xl hover:border-indigo-300 transition-all text-left"
                    >
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg"><Database size={20}/></div>
                            <div>
                                <h4 className="font-bold text-slate-800 text-sm">Centro de Datos</h4>
                                <p className="text-[10px] text-slate-500">Copia de seguridad y restauración.</p>
                            </div>
                        </div>
                        <Settings size={16} className="text-slate-400" />
                    </button>
                </div>
            </div>

            <Modal isOpen={isDbModalOpen} onClose={() => setIsDbModalOpen(false)} title="Mantenimiento de Base de Datos">
                <div className="space-y-4">
                    <div className="bg-amber-50 p-3 rounded-lg border border-amber-100 flex gap-3">
                        <ShieldAlert size={20} className="text-amber-600 shrink-0 mt-0.5" />
                        <p className="text-xs text-amber-800">Tus datos se guardan solo en este navegador. Te recomendamos exportarlos regularmente.</p>
                    </div>

                    <div className="space-y-2">
                        <Button onClick={exportDatabase} className="w-full justify-start font-bold" variant="secondary">
                            <Download size={18} /> Exportar Base de Datos (.json)
                        </Button>
                        <Button onClick={() => dbInputRef.current?.click()} className="w-full justify-start font-bold" variant="secondary">
                            <Upload size={18} /> Restaurar desde Archivo
                        </Button>
                        <input type="file" ref={dbInputRef} onChange={handleDbImport} className="hidden" accept=".json" />
                    </div>

                    <div className="pt-4 border-t">
                        <Button onClick={() => { if(confirm('¿Seguro? Se borrarán todos tus datos.')) clearDatabase(); }} className="w-full justify-start font-bold" variant="danger">
                            <Trash2 size={18} /> Borrar Base de Datos y Salir
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    )
}

const MainApp = () => {
    const user = useStore(state => state.user);
    const logout = useStore(state => state.logout);
    const addTask = useStore(state => state.addTask);
    const groups = useStore(state => state.groups);
    
    const [activeTab, setActiveTab] = useState<'dashboard' | 'tasks' | 'groups' | 'rewards' | 'profile' | 'admin'>('dashboard');
    const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isAiModalOpen, setIsAiModalOpen] = useState(false);
    const [newTask, setNewTask] = useState({ title: '', category: Category.PERSONAL, priority: Priority.MEDIUM, frequency: Frequency.ONCE, isHabit: false, startTime: '', endTime: '', notificationType: NotificationType.EMAIL });

    if (user?.accessStatus === AccessStatus.RESTRICTED) {
        return (
            <div className="h-screen flex flex-col items-center justify-center p-6 bg-slate-100 text-center">
                <div className="bg-red-100 p-6 rounded-full mb-4 animate-bounce"><ShieldAlert size={64} className="text-red-500" /></div>
                <h1 className="text-2xl font-bold text-slate-800 mb-2">Acceso Restringido</h1>
                <p className="text-slate-600 mb-6">Tu cuenta ha sido pausada por el administrador.</p>
                <Button onClick={logout} variant="secondary">Cerrar Sesión</Button>
            </div>
        );
    }

    const renderContent = () => {
        switch (activeTab) {
            case 'dashboard': return <Dashboard />;
            case 'tasks': return (
                <div className="animate-fade-in">
                    <div className="flex overflow-x-auto gap-2 pb-4 no-scrollbar px-1">
                        <button onClick={() => setSelectedCategory(null)} className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${!selectedCategory ? 'bg-slate-800 text-white shadow-md' : 'bg-white text-slate-500 border'}`}>Todas</button>
                        {Object.values(Category).map(cat => {
                            const style = getCategoryDetails(cat);
                            return <button key={cat} onClick={() => setSelectedCategory(cat)} className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${selectedCategory === cat ? `${style.color} text-white shadow-md` : `bg-white ${style.text} border`}`}>{cat}</button>
                        })}
                    </div>
                    <TaskList categoryFilter={selectedCategory as any} />
                </div>
            );
            case 'profile': return <ProfileAndSettings />;
            default: return <Dashboard />;
        }
    };

    return (
        <div className="flex bg-slate-950 min-h-screen text-slate-100 font-sans relative overflow-hidden">
            {/* Background blobs for premium feel */}
            <div className="absolute top-0 left-0 w-full h-96 bg-violet-600/10 blur-3xl pointer-events-none"></div>

            {/* Desktop Sidebar */}
            <div className="hidden md:flex flex-col w-64 bg-slate-900/80 backdrop-blur-xl border-r border-white/5 z-20">
                <div className="p-6 flex items-center gap-3 border-b border-white/5">
                    <div className="bg-gradient-to-br from-violet-500 to-fuchsia-600 p-2 rounded-xl shadow-[0_0_15px_rgba(139,92,246,0.5)]">
                        <Crown className="text-white" size={24} />
                    </div>
                    <span className="font-extrabold text-xl tracking-tight text-white">Tareas Pro</span>
                </div>
                
                <nav className="flex-1 p-4 space-y-2">
                    <button onClick={() => setActiveTab('dashboard')} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'dashboard' ? 'bg-violet-500/20 text-violet-400 font-bold' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'}`}><LayoutDashboard size={20} /> Inicio</button>
                    <button onClick={() => setActiveTab('tasks')} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'tasks' ? 'bg-violet-500/20 text-violet-400 font-bold' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'}`}><CheckSquare size={20} /> Mis Tareas</button>
                    <button onClick={() => setActiveTab('profile')} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'profile' ? 'bg-violet-500/20 text-violet-400 font-bold' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'}`}><UserIcon size={20} /> Perfil</button>
                    
                    {user?.role === UserRole.ADMIN && (
                        <button onClick={() => setActiveTab('admin')} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'admin' ? 'bg-emerald-500/20 text-emerald-400 font-bold' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'}`}><ShieldAlert size={20} /> Admin Panel</button>
                    )}
                </nav>

                <div className="p-4 border-t border-white/5">
                    <button onClick={logout} className="w-full flex items-center gap-3 p-3 rounded-xl text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition-all"><LogOut size={20} /> Cerrar Sesión</button>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col h-screen overflow-hidden relative z-10 w-full">
                {/* Mobile Header */}
                <div className="md:hidden bg-slate-900/80 backdrop-blur-md border-b border-white/5 p-4 flex justify-between items-center z-20 sticky top-0">
                    <div className="flex items-center gap-2">
                        <div className="bg-gradient-to-br from-violet-500 to-fuchsia-600 p-1.5 rounded-lg">
                            <Crown className="text-white" size={16} />
                        </div>
                        <span className="font-bold text-white tracking-tight">Tareas Pro</span>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 md:p-8 no-scrollbar pb-32 md:pb-8">{renderContent()}</div>
                
                {/* Floating Action Buttons */}
                <div className="absolute bottom-24 right-6 md:bottom-8 md:right-8 z-30 flex flex-col gap-4">
                    <button onClick={() => setIsAiModalOpen(true)} className="w-14 h-14 bg-slate-800/80 backdrop-blur border border-white/10 rounded-full text-fuchsia-400 shadow-xl flex items-center justify-center hover:scale-110 hover:bg-slate-700 transition-all"><Sparkles size={24} /></button>
                    <button onClick={() => setIsAddModalOpen(true)} className="w-16 h-16 bg-gradient-to-r from-violet-600 to-fuchsia-600 rounded-full text-white shadow-[0_0_20px_rgba(139,92,246,0.6)] flex items-center justify-center hover:scale-110 transition-all"><Plus size={32} /></button>
                </div>

                {/* Mobile Bottom Navigation (Glassmorphism) */}
                <div className="md:hidden fixed bottom-4 left-4 right-4 bg-slate-900/70 backdrop-blur-xl border border-white/10 rounded-3xl flex justify-around items-center p-2 z-30 shadow-2xl">
                    <button onClick={() => setActiveTab('dashboard')} className={`flex flex-col items-center p-2 rounded-2xl w-16 transition-all ${activeTab === 'dashboard' ? 'bg-white/10 text-violet-400' : 'text-slate-400'}`}><LayoutDashboard size={22} /><span className="text-[9px] font-bold mt-1">Inicio</span></button>
                    <button onClick={() => setActiveTab('tasks')} className={`flex flex-col items-center p-2 rounded-2xl w-16 transition-all ${activeTab === 'tasks' ? 'bg-white/10 text-violet-400' : 'text-slate-400'}`}><CheckSquare size={22} /><span className="text-[9px] font-bold mt-1">Tareas</span></button>
                    <button onClick={() => setActiveTab('profile')} className={`flex flex-col items-center p-2 rounded-2xl w-16 transition-all ${activeTab === 'profile' ? 'bg-white/10 text-violet-400' : 'text-slate-400'}`}><UserIcon size={22} /><span className="text-[9px] font-bold mt-1">Perfil</span></button>
                </div>
            </div>
            
            <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Nueva Actividad">
                <div className="space-y-4">
                    <Input label="Título" value={newTask.title} onChange={(e: any) => setNewTask({...newTask, title: e.target.value})} placeholder="Ej: Gimnasio" />
                    <Select label="Categoría" value={newTask.category} onChange={(e: any) => setNewTask({...newTask, category: e.target.value})} options={Object.values(Category).map(c => ({label: c, value: c}))} />
                    <div className="grid grid-cols-2 gap-3">
                        <Input type="time" label="Hora Inicio" value={newTask.startTime} onChange={(e: any) => setNewTask({...newTask, startTime: e.target.value})} />
                        <Input type="time" label="Hora Fin" value={newTask.endTime} onChange={(e: any) => setNewTask({...newTask, endTime: e.target.value})} />
                    </div>
                    <Button onClick={() => { addTask(newTask); setIsAddModalOpen(false); }} className="w-full mt-4 bg-violet-600 hover:bg-violet-700" disabled={!newTask.title}>Crear Actividad</Button>
                </div>
            </Modal>
            <AICoachModal isOpen={isAiModalOpen} onClose={() => setIsAiModalOpen(false)} onAddHabit={(name: string, cat: Category) => addTask({ title: name, category: cat, priority: Priority.MEDIUM, frequency: Frequency.DAILY, isHabit: true, notificationType: NotificationType.VOICE })} />
        </div>
    );
};

const App = () => (
  <AppProvider>
    <AppContent />
  </AppProvider>
);

const AppContent = () => {
  const user = useStore(state => state.user);
  const loading = useStore(state => state.loading);
  if (loading) return <div className="h-screen flex items-center justify-center bg-slate-950 flex-col gap-4"><RefreshCw className="animate-spin text-violet-500" size={32}/><p className="text-slate-400 font-medium text-sm">Conectando a Tu Cerebro...</p></div>;
  return user ? <MainApp /> : <LoginScreen />;
};

export default App;

// Icon fallback for Sparkles
const Sparkles = ({size}: {size: number}) => <span style={{fontSize: size}}>✨</span>;
