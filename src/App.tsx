import { useEffect, useState, useRef } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut, 
  User 
} from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  setDoc, 
  doc, 
  serverTimestamp, 
  updateDoc,
  deleteDoc,
  limit,
  getDocs
} from 'firebase/firestore';
import { 
  auth, 
  db, 
  googleProvider, 
  handleFirestoreError, 
  OperationType 
} from './firebase';
import { 
  UserProfile, 
  Message, 
  DiaryEntry, 
  Notification, 
  Poll 
} from './types';
import { COMMUNITIES, DOMAINS, SKILLS_SUGGESTIONS } from './constants';
import { 
  MessageSquare, 
  Users, 
  BookOpen, 
  LogOut, 
  Search, 
  Bell, 
  Plus, 
  Send, 
  Paperclip, 
  BarChart2, 
  Code, 
  FileText, 
  Edit, 
  Trash2, 
  AtSign, 
  Reply, 
  X, 
  CheckCircle2, 
  User as UserIcon,
  ChevronRight,
  Menu
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format } from 'date-fns';
import ReactMarkdown from 'react-markdown';
import { deepSearch } from './services/geminiService';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Components ---

const Button = ({ children, className, onClick, type = 'button', variant = 'default' }: { 
  children: React.ReactNode, 
  className?: string, 
  onClick?: () => void, 
  type?: 'button' | 'submit',
  variant?: 'default' | 'danger'
}) => (
  <button 
    type={type} 
    onClick={onClick} 
    className={cn("btn-sharp group shrink-0", className)}
    style={{ 
      '--button_color': variant === 'danger' ? '#fee2e2' : '#e8e8e8',
      '--button_outline_color': '#000000'
    } as any}
  >
    <span className="btn-sharp-top border-b-4">
      {children}
    </span>
  </button>
);

const Card = ({ children, className }: { children: React.ReactNode, className?: string }) => (
  <div className={cn("card-sharp p-4", className)}>
    {children}
  </div>
);

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'general' | 'diary' | string>('general');
  const [isSidebarOpen, setSidebarOpen] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  // Auth & Profile Sync
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const profileRef = doc(db, 'users', u.uid);
        const unsubscribeProfile = onSnapshot(profileRef, (docSnap) => {
          if (docSnap.exists()) {
            setProfile(docSnap.data() as UserProfile);
          } else {
            setProfile(null);
          }
          setLoading(false);
        }, (err) => handleFirestoreError(err, OperationType.GET, 'users'));
        return () => unsubscribeProfile();
      } else {
        setProfile(null);
        setLoading(false);
      }
    });
    return () => unsubscribeAuth();
  }, []);

  // Notifications Sync
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'notifications'), 
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    return onSnapshot(q, (snap) => {
      setNotifications(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification)));
    });
  }, [user]);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error(err);
    }
  };

  const handleOnboarding = async (formData: Partial<UserProfile>) => {
    if (!user) return;
    const newProfile: UserProfile = {
      uid: user.uid,
      fullName: formData.fullName || user.displayName || '',
      username: formData.username || user.email?.split('@')[0] || user.uid.slice(0, 5),
      email: user.email || '',
      skills: formData.skills || [],
      domain: formData.domain || 'pm-ops',
      onboarded: true,
      photoURL: user.photoURL || '',
      communities: [formData.domain || 'pm-ops']
    };
    await setDoc(doc(db, 'users', user.uid), newProfile);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen space-y-4">
        <div className="w-12 h-12 border-4 border-black border-t-transparent animate-spin" />
        <p className="font-bold uppercase tracking-widest text-sm">Initializing TeamFriend...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center h-screen p-4">
        <Card className="max-w-md w-full text-center space-y-6 py-12">
          <div className="flex justify-center flex-col items-center">
             <div className="w-16 h-16 bg-black flex items-center justify-center mb-6">
               <Users className="text-white w-10 h-10" />
             </div>
             <h1 className="text-4xl font-black uppercase italic tracking-tighter">TeamFriend</h1>
             <p className="text-gray-500 font-medium">Internal Startup Collaboration Platform</p>
          </div>
          <Button onClick={handleLogin} className="w-full">
            <div className="flex items-center justify-center gap-2">
              <UserIcon className="w-5 h-5" />
              Sign in with Google
            </div>
          </Button>
        </Card>
      </div>
    );
  }

  if (!profile || !profile.onboarded) {
    return <OnboardingScreen user={user} onComplete={handleOnboarding} />;
  }

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="flex h-screen overflow-hidden border-4 border-black box-border">
      {/* Sidebar */}
      <motion.aside 
        initial={false}
        animate={{ width: isSidebarOpen ? 280 : 0, opacity: isSidebarOpen ? 1 : 0 }}
        className="bg-white border-r-4 border-black flex flex-col z-20 overflow-hidden relative h-full"
      >
        <div className="p-6 border-b-4 border-black shrink-0 bg-[#ff5722] text-white">
          <h1 className="text-2xl font-black uppercase italic tracking-tighter">TeamFriend</h1>
        </div>

        <nav className="flex-1 overflow-y-auto p-4 space-y-6">
          <section>
            <h3 className="text-[10px] font-black uppercase text-gray-500 mb-1 px-4 py-2 border-b-2 border-black bg-gray-100">General</h3>
            <button 
              onClick={() => setActiveTab('general')}
              className={cn(
                "w-full flex items-center gap-3 p-4 font-bold uppercase text-sm border-b border-gray-200 transition-all text-left",
                activeTab === 'general' ? "bg-black text-white" : "hover:bg-gray-100"
              )}
            >
              <MessageSquare className="w-4 h-4" />
              General Discussion
              {activeTab === 'general' && <ChevronRight className="ml-auto w-4 h-4" />}
            </button>
          </section>

          <section>
            <h3 className="text-[10px] font-black uppercase text-gray-500 mb-1 px-4 py-2 border-b-2 border-black bg-gray-100">Communities</h3>
            <div className="flex flex-col">
              {COMMUNITIES.map(c => (
                <button 
                  key={c.id}
                  onClick={() => setActiveTab(c.id)}
                  className={cn(
                    "w-full flex items-center gap-3 p-4 font-bold uppercase text-xs text-left border-b border-gray-200 transition-all",
                    activeTab === c.id ? "bg-black text-white" : "hover:bg-gray-100"
                  )}
                >
                  <Users className="w-4 h-4 min-w-[16px]" />
                  <span className="truncate">{c.name}</span>
                  {activeTab === c.id && <ChevronRight className="ml-auto w-4 h-4" />}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3 className="text-[10px] font-black uppercase text-gray-500 mb-1 px-4 py-2 border-b-2 border-black bg-gray-100">Personal</h3>
            <button 
              onClick={() => setActiveTab('diary')}
              className={cn(
                "w-full flex items-center gap-3 p-4 font-bold uppercase text-sm border-b border-gray-200 transition-all text-left",
                activeTab === 'diary' ? "bg-[#2196f3] text-white" : "hover:bg-gray-100"
              )}
            >
              <BookOpen className="w-4 h-4" />
              Knowledge Vault
              {activeTab === 'diary' && <ChevronRight className="ml-auto w-4 h-4" />}
            </button>
          </section>
        </nav>

        <div className="p-4 border-t-4 border-black bg-gray-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="w-10 h-10 border-2 border-black bg-white flex-shrink-0">
               {profile.photoURL ? (
                 <img src={profile.photoURL} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
               ) : (
                 <UserIcon className="w-full h-full p-2" />
               )}
            </div>
            <div className="truncate">
              <p className="text-xs font-black uppercase truncate">{profile.fullName}</p>
              <p className="text-[10px] text-gray-500 font-bold uppercase truncate">{profile.domain}</p>
            </div>
          </div>
          <button onClick={() => signOut(auth)} className="p-2 hover:bg-red-100 border-2 border-transparent hover:border-black transition-all">
            <LogOut className="w-4 h-4 text-red-600" />
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col bg-opacity-50 min-w-0 bg-white relative h-full">
        {/* Header */}
        <header className="h-16 border-b-4 border-black bg-white px-6 flex items-center justify-between z-10 shrink-0">
          <div className="flex items-center gap-4">
            <button onClick={() => setSidebarOpen(!isSidebarOpen)} className="p-2 border-2 border-black bg-white hover:bg-gray-100">
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              <h2 className="font-black uppercase italic tracking-tight hidden sm:block">
                {activeTab === 'general' ? 'General Discussion' : 
                 activeTab === 'diary' ? 'Personal Knowledge Vault' : 
                 COMMUNITIES.find(c => c.id === activeTab)?.name}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
             <button onClick={() => setShowSearch(!showSearch)} className="p-2 border-2 border-black bg-white hover:bg-gray-100 group relative">
                <Search className="w-5 h-5" />
             </button>
             <button onClick={() => setShowNotifications(!showNotifications)} className="p-2 border-2 border-black bg-white hover:bg-gray-100 relative group">
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-red-600 text-white text-[10px] font-black w-5 h-5 flex items-center justify-center border-2 border-black">
                    {unreadCount}
                  </span>
                )}
             </button>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 relative overflow-hidden flex flex-col h-full">
          {activeTab === 'diary' ? (
            <DiarySection profile={profile} />
          ) : (
            <ChatSection 
              chatId={activeTab} 
              profile={profile} 
              isMember={activeTab === 'general' || profile.communities.includes(activeTab)} 
            />
          )}
        </div>

        {/* Overlays */}
        <AnimatePresence>
          {showNotifications && (
            <NotificationOverlay 
              notifications={notifications} 
              onClose={() => setShowNotifications(false)} 
            />
          )}
          {showSearch && (
            <EnhancedSearchOverlay 
              userUid={user.uid}
              onClose={() => setShowSearch(false)} 
            />
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

// --- Onboarding Screen ---

function OnboardingScreen({ user, onComplete }: { user: User, onComplete: (data: Partial<UserProfile>) => void }) {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    fullName: user.displayName || '',
    username: user.email?.split('@')[0] || '',
    skills: [] as string[],
    domain: 'coder'
  });

  const [skillInput, setSkillInput] = useState('');

  const addSkill = (skill: string) => {
    if (skill && !formData.skills.includes(skill)) {
      setFormData({ ...formData, skills: [...formData.skills, skill] });
    }
    setSkillInput('');
  };

  return (
    <div className="flex h-screen items-center justify-center p-4">
      <Card className="max-w-md w-full p-8">
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
             <h2 className="text-3xl font-black uppercase italic tracking-tighter">Onboarding</h2>
             <span className="text-xs font-black bg-black text-white px-2 py-1">Step {step}/2</span>
          </div>
          <div className="h-2 bg-gray-100 overflow-hidden border-2 border-black">
            <motion.div 
               className="h-full bg-black" 
               initial={{ width: 0 }} 
               animate={{ width: step === 1 ? '50%' : '100%' }} 
            />
          </div>
        </div>

        {step === 1 ? (
          <div className="space-y-6">
            <div>
              <label className="block text-xs font-black uppercase mb-1">Full Name</label>
              <input 
                type="text" 
                value={formData.fullName}
                onChange={e => setFormData({ ...formData, fullName: e.target.value })}
                className="w-full border-4 border-black p-3 font-bold"
                placeholder="Nishat Alam"
              />
            </div>
            <div>
              <label className="block text-xs font-black uppercase mb-1">Username (for @mentions)</label>
              <input 
                type="text" 
                value={formData.username}
                onChange={e => setFormData({ ...formData, username: e.target.value.toLowerCase().replace(/\s/g, '') })}
                className="w-full border-4 border-black p-3 font-bold"
                placeholder="nishat"
              />
            </div>
            <div>
              <label className="block text-xs font-black uppercase mb-1">Functional Domain</label>
              <select 
                value={formData.domain}
                onChange={e => setFormData({ ...formData, domain: e.target.value })}
                className="w-full border-4 border-black p-3 font-bold bg-white"
              >
                {DOMAINS.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <Button onClick={() => setStep(2)} className="w-full">
               Next <ChevronRight className="inline w-4 h-4" />
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <label className="block text-xs font-black uppercase mb-1">Skills (Multi-select)</label>
              <div className="flex gap-2 mb-4">
                <input 
                  type="text" 
                  value={skillInput}
                  onChange={e => setSkillInput(e.target.value)}
                  onKeyPress={e => e.key === 'Enter' && addSkill(skillInput)}
                  className="flex-1 border-4 border-black p-3 font-bold"
                  placeholder="e.g. React"
                />
                <button onClick={() => addSkill(skillInput)} className="border-4 border-black p-3 bg-black text-white"><Plus /></button>
              </div>
              <div className="flex flex-wrap gap-2">
                {formData.skills.map(s => (
                  <span key={s} className="bg-yellow-200 border-2 border-black px-2 py-1 text-xs font-bold flex items-center gap-1">
                    {s} <X className="w-3 h-3 cursor-pointer" onClick={() => setFormData({...formData, skills: formData.skills.filter(x => x !== s)})} />
                  </span>
                ))}
              </div>
            </div>
            <div className="space-y-2">
               <p className="text-[10px] font-black uppercase text-gray-400">Suggestions</p>
               <div className="flex flex-wrap gap-1">
                 {SKILLS_SUGGESTIONS.slice(0, 8).map(s => (
                   <button 
                     key={s} 
                     onClick={() => addSkill(s)}
                     className="text-[10px] border border-black hover:bg-black hover:text-white px-2 py-1 font-bold"
                   >
                     {s}
                   </button>
                 ))}
               </div>
            </div>
            <div className="flex gap-4">
              <Button onClick={() => setStep(1)} className="flex-1" variant="default">Back</Button>
              <Button onClick={() => onComplete(formData)} className="flex-1" variant="default">Complete</Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

// --- Chat Section ---

function ChatSection({ chatId, profile, isMember }: { chatId: string, profile: UserProfile, isMember: boolean }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [showPollCreator, setShowPollCreator] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'messages'), 
      where('chatId', '==', chatId), 
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const unsub = onSnapshot(q, (snap) => {
      setMessages(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'messages'));
    return unsub;
  }, [chatId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim() && !replyTo) return;

    const mentions = inputText.match(/@\w+/g)?.map(m => m.slice(1)) || [];

    const newMessage = {
      chatId,
      text: inputText,
      authorUid: profile.uid,
      authorName: profile.fullName,
      authorPhoto: profile.photoURL,
      createdAt: serverTimestamp(),
      mentions,
      replyTo: replyTo?.id
    };

    try {
      const docRef = await addDoc(collection(db, 'messages'), newMessage);
      
      // Handle Notifications for Mentions
      if (mentions.length > 0) {
        const usersSnap = await getDocs(
          query(collection(db, 'users'), where('username', 'in', mentions))
        );
        
        const notificationPromises = usersSnap.docs.map(userDoc => {
          const targetUid = userDoc.id;
          if (targetUid === profile.uid) return Promise.resolve(); // Don't notify self

          return addDoc(collection(db, 'notifications'), {
            userId: targetUid,
            senderId: profile.uid,
            senderName: profile.fullName,
            type: 'mention',
            chatId,
            messageId: docRef.id,
            read: false,
            createdAt: serverTimestamp()
          });
        });

        await Promise.all(notificationPromises);
      }

      setInputText('');
      setReplyTo(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'messages');
    }
  };

  const createPoll = async (question: string, options: string[]) => {
    const poll: Poll = {
      question,
      options,
      votes: options.reduce((acc, _, i) => ({ ...acc, [i]: 0 }), {}),
      voters: {}
    };
    await addDoc(collection(db, 'messages'), {
      chatId,
      authorUid: profile.uid,
      authorName: profile.fullName,
      authorPhoto: profile.photoURL,
      createdAt: serverTimestamp(),
      poll,
      text: `Poll: ${question}`
    });
    setShowPollCreator(false);
  };

  const handleVote = async (messageId: string, poll: Poll, optionIndex: number) => {
    if (!poll.voters) poll.voters = {};
    const oldVote = poll.voters[profile.uid];
    
    const newVotes = { ...poll.votes };
    if (oldVote !== undefined) {
      newVotes[oldVote] = Math.max(0, (newVotes[oldVote] || 0) - 1);
    }
    newVotes[optionIndex] = (newVotes[optionIndex] || 0) + 1;
    
    const newVoters = { ...poll.voters, [profile.uid]: optionIndex };

    await updateDoc(doc(db, 'messages', messageId), {
      'poll.votes': newVotes,
      'poll.voters': newVoters
    });
  };

  return (
    <div className="flex flex-col h-full bg-white bg-opacity-30 backdrop-blur-sm">
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-4 scroll-smooth"
      >
        {messages.map((m) => (
          <ChatMessage 
            key={m.id} 
            message={m} 
            isMe={m.authorUid === profile.uid} 
            onReply={() => setReplyTo(m)}
            onVote={(idx) => m.poll && handleVote(m.id, m.poll, idx)}
            userProfile={profile}
          />
        ))}
      </div>

      <div className="p-4 bg-white border-t-4 border-black shrink-0 shadow-lg relative z-10">
        {replyTo && (
           <div className="mb-2 bg-gray-100 border-l-4 border-black p-2 flex justify-between items-center text-xs font-bold">
             <div className="truncate">Replying to <span className="uppercase">{replyTo.authorName}</span>: {replyTo.text}</div>
             <button onClick={() => setReplyTo(null)} className="p-1"><X className="w-3 h-3" /></button>
           </div>
        )}
        
        {!isMember ? (
          <div className="p-4 bg-gray-100 border-2 border-black text-center font-black uppercase tracking-widest text-sm">
            Read Only Community
          </div>
        ) : (
          <form onSubmit={sendMessage} className="space-y-3">
             <div className="flex gap-2">
               <input 
                 type="text"
                 value={inputText}
                 onChange={e => setInputText(e.target.value)}
                 className="flex-1 border-4 border-black p-3 font-bold"
                 placeholder="Type your message... (Use @username for mentions)"
               />
               <Button type="submit" className="flex-shrink-0">
                 <Send className="w-5 h-5" />
               </Button>
             </div>
             <div className="flex gap-2">
                <button type="button" onClick={() => setShowPollCreator(true)} className="p-2 border-2 border-black hover:bg-black hover:text-white transition-all">
                   <BarChart2 className="w-4 h-4" />
                </button>
                <button type="button" className="p-2 border-2 border-black hover:bg-black hover:text-white transition-all">
                   <Paperclip className="w-4 h-4" />
                </button>
             </div>
          </form>
        )}
      </div>

      <AnimatePresence>
        {showPollCreator && <PollCreator onCancel={() => setShowPollCreator(false)} onCreate={createPoll} />}
      </AnimatePresence>
    </div>
  );
}

function ChatMessage({ message, isMe, onReply, onVote, userProfile }: { 
  message: Message, isMe: boolean, onReply: () => void, onVote: (idx: number) => void, userProfile: UserProfile 
}) {
  const parts = message.text.split(/(@\w+)/g);
  const content = parts.map((part, i) => {
    if (part.startsWith('@')) return <span key={i} className="text-red-600 font-bold underline cursor-pointer">{part}</span>;
    return part;
  });

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("flex gap-3", isMe ? "flex-row-reverse" : "flex-row")}
    >
      <div className="w-8 h-8 flex-shrink-0 border-2 border-black bg-white overflow-hidden self-end">
        {message.authorPhoto ? (
          <img src={message.authorPhoto} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <UserIcon className="w-full h-full p-1" />
        )}
      </div>
      <div className={cn("max-w-[70%] space-y-1 flex flex-col", isMe ? "items-end text-right" : "items-start text-left")}>
        <div className="flex items-center gap-2 text-[10px] font-black uppercase text-gray-400">
           <span>{message.authorName}</span>
           <span>•</span>
           <span>{message.createdAt && typeof message.createdAt.toDate === 'function' ? format(message.createdAt.toDate(), 'HH:mm') : '...'}</span>
        </div>
        
        <div className={cn(
          "card-sharp p-3 relative group transition-all",
          isMe ? "bg-black text-white" : "bg-white text-black",
          message.mentions.includes(userProfile.username) && "message-mention",
          message.poll && "poll-card"
        )}>
           {message.replyTo && (
             <div className="mb-2 p-1 bg-opacity-20 bg-gray-500 text-[10px] italic border-l-2 border-current">
               Referenced a message
             </div>
           )}

           {message.poll ? (
             <div className="space-y-3 min-w-[200px]">
               <h3 className="font-black uppercase italic border-b border-current pb-2 mb-2">{message.poll.question}</h3>
               <div className="space-y-2">
                 {message.poll.options.map((opt, i) => {
                   const votes = message.poll!.votes[i] || 0;
                   const total = Object.values(message.poll!.votes).reduce((a, b) => a + b, 0);
                   const pct = total === 0 ? 0 : (votes / total) * 100;
                   const isVoted = message.poll!.voters?.[userProfile.uid] === i;

                   return (
                     <div key={i} className="relative">
                       <div 
                         className="absolute inset-0 bg-current opacity-10 transition-all z-0" 
                         style={{ width: `${pct}%` }} 
                       />
                       <label className="flex items-center gap-3 p-2 relative z-10 cursor-pointer w-full">
                          <label className="poll-container shrink-0">
                            <input 
                              type="radio" 
                              name={`poll-${message.id}`} 
                              checked={isVoted}
                              onChange={() => onVote(i)}
                            />
                            <div className="checkmark"></div>
                          </label>
                          <div className="flex-1 flex justify-between items-center text-xs font-bold uppercase gap-2">
                            <span className="truncate">{opt}</span>
                            <span className="shrink-0">{votes}</span>
                          </div>
                       </label>
                     </div>
                   );
                 })}
               </div>
             </div>
           ) : (
             <p className="text-sm font-bold whitespace-pre-wrap">{content}</p>
           )}

           <div className={cn(
             "absolute top-0 opacity-0 group-hover:opacity-100 transition-opacity z-20",
             isMe ? "-left-12" : "-right-12"
           )}>
              <button 
                onClick={onReply}
                className="p-2 border-2 border-black bg-white text-black hover:bg-gray-100"
              >
                <Reply className="w-3 h-3" />
              </button>
           </div>
        </div>
      </div>
    </motion.div>
  );
}

function PollCreator({ onCancel, onCreate }: { onCancel: () => void, onCreate: (q: string, opts: string[]) => void }) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);

  const addOption = () => setOptions([...options, '']);
  const updateOption = (i: number, val: string) => {
    const next = [...options];
    next[i] = val;
    setOptions(next);
  };

  return (
    <div className="absolute inset-0 z-[100] flex items-center justify-center p-4 bg-black bg-opacity-20 backdrop-blur-sm">
      <Card className="max-w-md w-full p-6 space-y-6">
        <h2 className="text-xl font-black uppercase italic">Create New Poll</h2>
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-black uppercase mb-1">Question</label>
            <input 
              className="w-full border-4 border-black p-3 font-bold" 
              value={question}
              onChange={e => setQuestion(e.target.value)}
              placeholder="What's your preferred approach?"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-xs font-black uppercase mb-1">Options</label>
            {options.map((opt, i) => (
              <input 
                key={i}
                className="w-full border-4 border-black p-2 font-bold text-sm" 
                value={opt}
                onChange={e => updateOption(i, e.target.value)}
                placeholder={`Option ${i + 1}`}
              />
            ))}
            <button onClick={addOption} className="text-xs font-bold underline">+ Add Option</button>
          </div>
        </div>
        <div className="flex gap-4">
           <Button onClick={onCancel} className="flex-1" variant="danger">Cancel</Button>
           <Button onClick={() => onCreate(question, options.filter(o => o.trim()))} className="flex-1">Create</Button>
        </div>
      </Card>
    </div>
  );
}

// --- Diary Section ---

function DiarySection({ profile }: { profile: UserProfile }) {
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [showEditor, setShowEditor] = useState(false);
  const [editingEntry, setEditingEntry] = useState<DiaryEntry | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'diary'),
      where('authorUid', '==', profile.uid),
      orderBy('createdAt', 'desc')
    );
    return onSnapshot(q, (snap) => {
      setEntries(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as DiaryEntry)));
    });
  }, [profile]);

  const saveEntry = async (entry: Partial<DiaryEntry>) => {
    if (editingEntry) {
      await updateDoc(doc(db, 'diary', editingEntry.id), entry);
    } else {
      await addDoc(collection(db, 'diary'), {
        ...entry,
        authorUid: profile.uid,
        createdAt: serverTimestamp()
      });
    }
    setShowEditor(false);
    setEditingEntry(null);
  };

  const deleteEntry = async (id: string) => {
    if (confirm('Are you sure you want to delete this entry?')) {
       await deleteDoc(doc(db, 'diary', id));
    }
  };

  return (
    <div className="flex-1 flex flex-col p-6 overflow-hidden h-full">
      <div className="flex justify-between items-center mb-6 shrink-0">
         <div>
            <h2 className="text-2xl font-black uppercase italic">Vessel of Thought</h2>
            <p className="text-xs text-gray-500 font-bold uppercase">Private Knowledge Repository</p>
         </div>
         <Button onClick={() => setShowEditor(true)}>
            <div className="flex items-center gap-2">
               <Plus className="w-4 h-4" />
               New Entry
            </div>
         </Button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-6 pr-2">
        {entries.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center opacity-30 italic font-black uppercase">
             <BookOpen className="w-16 h-16 mb-4" />
             <p>No thoughts recorded yet</p>
          </div>
        ) : (
          entries.map(entry => (
            <Card key={entry.id} className="relative group overflow-hidden">
              <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-20">
                <button 
                  onClick={() => { setEditingEntry(entry); setShowEditor(true); }}
                  className="p-2 border-2 border-black bg-white hover:bg-gray-100"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => deleteEntry(entry.id)}
                  className="p-2 border-2 border-black bg-white hover:bg-red-50 text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-start gap-3 mb-4">
                 <div className="w-10 h-10 bg-black text-white flex items-center justify-center border-2 border-black shrink-0">
                   {entry.type === 'code' ? <Code className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                 </div>
                 <div className="min-w-0 flex-1">
                   <h3 className="text-lg font-black uppercase italic leading-tight truncate">{entry.title}</h3>
                   <div className="flex gap-2 text-[10px] font-black uppercase text-gray-400 mt-1">
                      <span>{entry.type}</span>
                      {entry.language && <span>• {entry.language}</span>}
                      <span>• {entry.createdAt && typeof entry.createdAt.toDate === 'function' ? format(entry.createdAt.toDate(), 'PPP') : '...'}</span>
                   </div>
                 </div>
              </div>

              {entry.subtitle && <p className="text-xs font-black uppercase text-gray-600 mb-2 truncate">{entry.subtitle}</p>}
              
              <div className="prose prose-sm max-w-none border-t-2 border-black pt-4 mt-4">
                 {entry.type === 'code' ? (
                   <div className="relative group/code">
                     <pre className="bg-gray-900 text-green-400 p-4 font-mono text-xs overflow-x-auto border-4 border-black border-r-8 border-b-8">
                       <code>{entry.content}</code>
                     </pre>
                   </div>
                 ) : (
                   <div className="font-medium text-gray-800 leading-relaxed">
                     <ReactMarkdown>{entry.content}</ReactMarkdown>
                   </div>
                 )}
              </div>
            </Card>
          ))
        )}
      </div>

      <AnimatePresence>
        {showEditor && (
          <DiaryEditor 
            entry={editingEntry} 
            onCancel={() => { setShowEditor(false); setEditingEntry(null); }}
            onSave={saveEntry}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function DiaryEditor({ entry, onCancel, onSave }: { entry: DiaryEntry | null, onCancel: () => void, onSave: (e: any) => void }) {
  const [formData, setFormData] = useState({
    title: entry?.title || '',
    subtitle: entry?.subtitle || '',
    content: entry?.content || '',
    type: entry?.type || 'text',
    language: entry?.language || ''
  });

  return (
    <div className="absolute inset-0 z-[100] flex items-center justify-center p-4 bg-black bg-opacity-20 backdrop-blur-sm">
      <Card className="max-w-2xl w-full p-8 space-y-6 overflow-y-auto max-h-[90vh]">
        <h2 className="text-2xl font-black uppercase italic">
          {entry ? 'Edit Reflection' : 'New Reflection'}
        </h2>
        
        <div className="grid grid-cols-2 gap-4">
           <div className="col-span-2">
              <label className="block text-xs font-black uppercase mb-1">Title</label>
              <input 
                className="w-full border-4 border-black p-3 font-bold" 
                value={formData.title}
                onChange={e => setFormData({...formData, title: e.target.value})}
                placeholder="The Architectural Burden"
              />
           </div>
           <div>
              <label className="block text-xs font-black uppercase mb-1">Type</label>
              <select 
                className="w-full border-4 border-black p-3 font-bold bg-white"
                value={formData.type}
                onChange={e => setFormData({...formData, type: e.target.value as any})}
              >
                <option value="text">Rich Text / Markdown</option>
                <option value="code">Code Snippet</option>
              </select>
           </div>
           <div>
              <label className="block text-xs font-black uppercase mb-1">Context / Language</label>
              <input 
                className="w-full border-4 border-black p-3 font-bold" 
                value={formData.language}
                onChange={e => setFormData({...formData, language: e.target.value})}
                placeholder="e.g. JavaScript or Design"
              />
           </div>
           <div className="col-span-2">
              <label className="block text-xs font-black uppercase mb-1">Content</label>
              <textarea 
                className="w-full border-4 border-black p-3 font-bold min-h-[200px]" 
                value={formData.content}
                onChange={e => setFormData({...formData, content: e.target.value})}
                placeholder="Unfold your thoughts here..."
              />
           </div>
        </div>

        <div className="flex gap-4">
           <Button onClick={onCancel} className="flex-1" variant="danger">Discard</Button>
           <Button onClick={() => onSave(formData)} className="flex-1">Preserve</Button>
        </div>
      </Card>
    </div>
  );
}

// --- Notification Overlay ---

function NotificationOverlay({ notifications, onClose }: { notifications: Notification[], onClose: () => void }) {
  const markAsRead = async (id: string) => {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: 300 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 300 }}
      className="absolute top-16 right-0 bottom-0 w-80 bg-white border-l-4 border-black z-40 flex flex-col shadow-2xl"
    >
      <div className="p-4 border-b-4 border-black flex items-center justify-between shrink-0 bg-[#f0f0f0]">
         <h3 className="font-black uppercase italic">Pulse Feed</h3>
         <button onClick={onClose} className="p-1 hover:bg-black hover:text-white transition-colors"><X className="w-5 h-5" /></button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {notifications.length === 0 ? (
          <div className="p-12 text-center opacity-20 font-black uppercase text-xs italic">
            No pulses detected
          </div>
        ) : (
          notifications.map(n => (
            <div 
              key={n.id} 
              onClick={() => markAsRead(n.id)}
              className={cn(
                "p-4 border-b-2 border-gray-100 cursor-pointer hover:bg-gray-50 transition-all border-l-4",
                n.read ? "border-transparent" : "border-black bg-yellow-50"
              )}
            >
              <div className="flex items-start gap-3">
                 <div className="w-8 h-8 bg-black text-white flex items-center justify-center border-2 border-black flex-shrink-0">
                    {n.type === 'mention' ? <AtSign className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
                 </div>
                 <div className="flex-1 min-w-0">
                   <p className="text-xs font-bold leading-tight">
                     <span className="font-black uppercase">{n.senderName}</span> {n.type === 'mention' ? 'mentioned you' : 'sent a message'} in {COMMUNITIES.find(c => c.id === n.chatId)?.name || 'General'}.
                   </p>
                     <span>
                       {n.createdAt && typeof n.createdAt.toDate === 'function' ? format(n.createdAt.toDate(), 'HH:mm • MMM d') : '...'}
                     </span>
                 </div>
              </div>
            </div>
          ))
        )}
      </div>
    </motion.div>
  );
}

// --- Search Overlay ---

function EnhancedSearchOverlay({ userUid, onClose }: { userUid: string, onClose: () => void }) {
  const [queryVal, setQueryVal] = useState('');
  const [results, setResults] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryVal.trim()) return;

    setIsSearching(true);
    setResults(null);

    try {
      // Fetch some context
      const messagesSnap = await getDocs(
        query(collection(db, 'messages'), orderBy('createdAt', 'desc'), limit(50))
      );
      const diarySnap = await getDocs(
        query(collection(db, 'diary'), where('authorUid', '==', userUid), limit(50))
      );

      const messages = messagesSnap.docs.map(d => d.data() as Message);
      const diary = diarySnap.docs.map(d => d.data() as DiaryEntry);

      const response = await deepSearch(queryVal, messages, diary);
      setResults(response);
    } catch (err) {
      console.error(err);
      setResults("Search failed. Please ensure your API key is configured.");
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-[200] bg-black bg-opacity-40 backdrop-blur-md flex items-start justify-center p-8 pt-24"
    >
      <motion.div 
        initial={{ y: -20 }} 
        animate={{ y: 0 }}
        className="max-w-3xl w-full"
      >
        <Card className="p-0 overflow-hidden">
          <form onSubmit={handleSearch} className="flex items-center gap-4 p-6 border-b-4 border-black">
             <Search className="w-8 h-8 text-gray-400 shrink-0" />
             <input 
               autoFocus
               value={queryVal}
               onChange={e => setQueryVal(e.target.value)}
               className="flex-1 bg-transparent text-3xl font-black uppercase italic tracking-tighter border-none focus:ring-0 outline-none min-w-0"
               placeholder="Deep Search Knowledge..."
             />
             <button type="button" onClick={onClose} className="shrink-0"><X className="w-8 h-8" /></button>
          </form>
          <div className="p-6 max-h-[60vh] overflow-y-auto space-y-4">
             {isSearching ? (
               <div className="text-center py-12 opacity-50 space-y-4">
                  <div className="flex justify-center flex-col items-center">
                    <div className="w-12 h-12 border-4 border-black border-t-transparent animate-spin mb-4" />
                    <p className="font-black uppercase text-sm italic">Gemini is threading through content...</p>
                  </div>
                  <p className="text-[10px] font-bold">Querying messages, polls, documents, and reflections</p>
               </div>
             ) : results ? (
               <div className="prose prose-sm max-w-none">
                 <div className="bg-gray-50 border-4 border-black p-6 font-bold text-gray-800 leading-relaxed shadow-[6px_6px_0px_var(--ink)]">
                   <ReactMarkdown>{results}</ReactMarkdown>
                 </div>
               </div>
             ) : (
               <div className="text-center py-12 space-y-4">
                  <p className="font-black uppercase text-gray-300 italic">{queryVal ? 'Press Enter to Search' : 'No search intent captured'}</p>
                  <div className="flex justify-center gap-4 opacity-10">
                     <div className="w-12 h-12 border-2 border-black flex items-center justify-center"><CheckCircle2 /></div>
                     <div className="w-12 h-12 border-2 border-black flex items-center justify-center"><BookOpen /></div>
                     <div className="w-12 h-12 border-2 border-black flex items-center justify-center"><AtSign /></div>
                  </div>
               </div>
             )}
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}
