import React, { ReactNode, useEffect } from 'react';
import { create } from 'zustand';
import { Task, User, UserRole, MembershipTier, Category, Priority, INITIAL_REWARDS, Reward, LEVEL_THRESHOLDS, ADMIN_EMAIL, AccessStatus, GroupType, MemberStatus, Group } from './types';
import { auth, db, googleProvider, checkFirebase } from './services/firebase';
import { signInWithPopup, signOut as firebaseSignOut, onAuthStateChanged } from 'firebase/auth';
import { doc, setDoc, getDoc, updateDoc } from 'firebase/firestore';

const DATA_VERSION = "2.0";

const NEW_USER_TEMPLATE: User = {
  id: '',
  name: '',
  email: '',
  role: UserRole.USER,
  points: 0,
  level: 1,
  membership: MembershipTier.FREE,
  avatar: 'default',
  accessStatus: AccessStatus.ACTIVE,
  unlockedRewards: [],
  settings: { themeColor: 'indigo', darkMode: false, notifications: true },
  profileData: {
    fullName: '',
    birthDate: '1990-01-01',
    occupation: '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    bio: ''
  }
};

interface AppState {
  user: User | null;
  tasks: Task[];
  rewards: Reward[];
  groups: Group[];
  loading: boolean;
  
  // Actions
  login: (email?: string) => Promise<void>; // Modified to support Google Auth or fallback email
  logout: () => void;
  addTask: (task: Omit<Task, 'id' | 'points' | 'streak'>) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  unlockReward: (rewardId: string) => void;
  updateUser: (updates: Partial<User>) => void;
  updateUserAvatar: (base64Image: string) => void;
  addPoints: (amount: number) => void;
  requestSubscription: (tier: MembershipTier) => Promise<boolean>;
  
  // Group Functions
  createGroup: (name: string, type: GroupType, members: string[]) => void;
  respondToGroupInvite: (groupId: string, accept: boolean) => void;
  assignGroupTask: (groupId: string, task: Omit<Task, 'id' | 'points' | 'streak'>, assigneeEmail: string) => void;
  getGroupLeaderboard: (groupId: string) => { email: string, points: number, name: string }[];
  
  // Local DB Functions (Kept for compatibility)
  exportDatabase: () => void;
  importDatabase: (json: string) => boolean;
  clearDatabase: () => void;
  
  // Admin Functions
  adminGetAllUsers: () => { email: string, name: string, status: AccessStatus, membership: MembershipTier, lastLogin: string }[];
  adminToggleUserStatus: (targetEmail: string, status: AccessStatus) => void;
  adminGrantAccessDays: (targetEmail: string, days: number) => void;
}

const calculateLevel = (points: number) => {
  let level = 1;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (points >= LEVEL_THRESHOLDS[i]) level = i + 1;
  }
  return level;
};

// Zustand Store defined without React Context
export const useStore = create<AppState>((set, get) => ({
  user: null,
  tasks: [],
  rewards: INITIAL_REWARDS,
  groups: [],
  loading: false,

  login: async (emailFallback?: string) => {
    set({ loading: true });
    try {
      if (checkFirebase() && auth && googleProvider && !emailFallback) {
        // GOOGLE AUTH
        const result = await signInWithPopup(auth, googleProvider);
        const fbUser = result.user;
        const userEmail = fbUser.email!;
        
        // Fetch from Firestore
        const userRef = doc(db!, 'users', fbUser.uid);
        const userSnap = await getDoc(userRef);
        
        let userData: User;
        if (userSnap.exists()) {
            userData = userSnap.data() as User;
        } else {
            const role = userEmail.toLowerCase() === ADMIN_EMAIL.toLowerCase() ? UserRole.ADMIN : UserRole.USER;
            userData = { 
                ...NEW_USER_TEMPLATE, 
                id: fbUser.uid, 
                email: userEmail, 
                name: fbUser.displayName || userEmail.split('@')[0], 
                avatar: fbUser.photoURL || 'default',
                role 
            };
            await setDoc(userRef, userData);
        }
        set({ user: userData, loading: false });
      } else {
        // LOCAL FALLBACK (Legacy mode)
        const email = emailFallback || "test@example.com";
        const storageKey = `th_data_${email}`;
        const storedData = localStorage.getItem(storageKey);
        
        if (storedData) {
            const parsed = JSON.parse(storedData);
            set({ user: parsed.user, tasks: parsed.tasks || [], rewards: parsed.rewards || INITIAL_REWARDS, loading: false });
        } else {
            const role = email.toLowerCase() === ADMIN_EMAIL.toLowerCase() ? UserRole.ADMIN : UserRole.USER;
            const newUser: User = { ...NEW_USER_TEMPLATE, id: email, email, role, name: email.split('@')[0] };
            set({ user: newUser, tasks: [], rewards: INITIAL_REWARDS, loading: false });
        }
      }
    } catch (e) {
      console.error("Login failed:", e);
      set({ loading: false });
    }
  },

  logout: () => {
    if (checkFirebase() && auth) {
      firebaseSignOut(auth);
    }
    set({ user: null, tasks: [], groups: [] });
    localStorage.removeItem('th_active_session');
  },

  addTask: (taskData) => {
    const { user } = get();
    const newTask: Task = {
      ...taskData,
      id: Math.random().toString(36).substring(2, 11),
      points: taskData.priority === Priority.HIGH ? 20 : taskData.priority === Priority.MEDIUM ? 10 : 5,
      streak: 0,
      completed: false,
      habitStartDate: taskData.isHabit ? new Date().toISOString() : undefined,
      createdBy: user?.email
    };
    set(state => {
      const newTasks = [...state.tasks, newTask];
      if (!checkFirebase()) {
          // Sync local storage
          if (user) {
              localStorage.setItem(`th_data_${user.email}`, JSON.stringify({ user, tasks: newTasks, rewards: state.rewards }));
          }
      } else {
          // TODO: Sync to Firestore
      }
      return { tasks: newTasks };
    });
  },

  toggleTask: (id) => {
    set(state => {
      let earnedPoints = 0;
      const updatedTasks = state.tasks.map(t => {
        if (t.id === id) {
          const isCompleting = !t.completed;
          if (isCompleting) {
            earnedPoints = t.points;
            if (t.isHabit) { t.streak += 1; if(t.streak % 7 === 0) earnedPoints += 50; }
          } else {
              if (t.isHabit) { t.streak = Math.max(0, t.streak - 1); }
          }
          return { ...t, completed: isCompleting, lastCompleted: isCompleting ? new Date().toISOString() : t.lastCompleted };
        }
        return t;
      });
      
      if (earnedPoints > 0) {
          setTimeout(() => get().addPoints(earnedPoints), 10);
      }
      
      // Local sync fallback
      if(state.user && !checkFirebase()) {
         localStorage.setItem(`th_data_${state.user.email}`, JSON.stringify({ user: state.user, tasks: updatedTasks, rewards: state.rewards }));
      }
      
      return { tasks: updatedTasks };
    });
  },

  deleteTask: (id) => {
    set(state => {
        const newTasks = state.tasks.filter(t => t.id !== id);
        if(state.user && !checkFirebase()) {
             localStorage.setItem(`th_data_${state.user.email}`, JSON.stringify({ user: state.user, tasks: newTasks, rewards: state.rewards }));
        }
        return { tasks: newTasks };
    });
  },

  addPoints: (amount) => {
    set(state => {
      if (!state.user) return state;
      const newPoints = state.user.points + amount;
      const newUser = { ...state.user, points: newPoints, level: calculateLevel(newPoints) };
      if(!checkFirebase()) {
           localStorage.setItem(`th_data_${newUser.email}`, JSON.stringify({ user: newUser, tasks: state.tasks, rewards: state.rewards }));
      }
      return { user: newUser };
    });
  },

  unlockReward: (rewardId) => {
    set(state => {
      if (!state.user) return state;
      const reward = state.rewards.find(r => r.id === rewardId);
      if (reward && state.user.points >= reward.cost && !state.user.unlockedRewards.includes(rewardId)) {
        const newUser = {
          ...state.user,
          points: state.user.points - reward.cost,
          unlockedRewards: [...state.user.unlockedRewards, rewardId]
        };
        if(!checkFirebase()) {
             localStorage.setItem(`th_data_${newUser.email}`, JSON.stringify({ user: newUser, tasks: state.tasks, rewards: state.rewards }));
        }
        return { user: newUser };
      }
      return state;
    });
  },

  updateUser: (updates) => {
    set(state => {
      if (!state.user) return state;
      const newUser = { ...state.user, ...updates };
      if(!checkFirebase()) {
             localStorage.setItem(`th_data_${newUser.email}`, JSON.stringify({ user: newUser, tasks: state.tasks, rewards: state.rewards }));
      }
      return { user: newUser };
    });
  },

  updateUserAvatar: (base64) => {
      get().updateUser({ avatar: base64 });
  },

  requestSubscription: async (tier) => true,
  createGroup: (name, type, members) => {},
  respondToGroupInvite: (id, accept) => {},
  assignGroupTask: (groupId, taskData, assignee) => {},
  getGroupLeaderboard: (id) => [],

  exportDatabase: () => {
    const { user } = get();
    if (!user) return;
    const data = localStorage.getItem(`th_data_${user.email}`);
    if (!data) return;
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tareas_habitos_db_${user.name}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  importDatabase: (json) => {
     try {
         const parsed = JSON.parse(json);
         if (parsed.user) {
             set({ user: parsed.user, tasks: parsed.tasks || [], rewards: parsed.rewards || INITIAL_REWARDS });
             if(!checkFirebase()) {
                 localStorage.setItem(`th_data_${parsed.user.email}`, JSON.stringify(parsed));
             }
             return true;
         }
         return false;
     } catch (e) { return false; }
  },

  clearDatabase: () => {
    const { user } = get();
    if (user) {
        localStorage.removeItem(`th_data_${user.email}`);
        get().logout();
    }
  },

  adminGetAllUsers: () => [],
  adminToggleUserStatus: (t, s) => {},
  adminGrantAccessDays: (t, d) => {}
}));

// Proxy Component to prevent App.tsx from breaking immediately (Context replacement)
export const AppProvider = ({ children }: { children: ReactNode }) => {
    const user = useStore(state => state.user);
    
    // Auto-login logic from LocalStorage if Firebase is inactive
    useEffect(() => {
        if (!checkFirebase()) {
           const active = localStorage.getItem('th_active_session');
           if (active && !user) {
               useStore.getState().login(active);
           }
        } else {
            // Firebase real auto-login logic goes here
            if (auth) {
                onAuthStateChanged(auth, (fbUser) => {
                   if(fbUser && !user) {
                       useStore.getState().login(); // Triggers the google auth fetch flow
                   }
                });
            }
        }
    }, [user]);

    return <>{children}</>;
};
