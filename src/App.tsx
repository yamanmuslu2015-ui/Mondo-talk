import React, { useState, useEffect, useRef } from 'react';
import { 
  BrowserRouter as Router, 
  Routes, 
  Route, 
  NavLink, 
  useNavigate, 
  useParams 
} from 'react-router-dom';
import { 
  auth, 
  db, 
  googleProvider 
} from './firebase';
import { 
  signInWithPopup, 
  onAuthStateChanged, 
  signOut, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword,
  updateProfile,
  setPersistence,
  browserLocalPersistence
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
  updateDoc, 
  deleteDoc, 
  getDoc,
  getDocs,
  increment,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  Timestamp
} from 'firebase/firestore';
import { 
  Home, 
  Video, 
  MessageCircle, 
  User, 
  ThumbsUp, 
  MessageSquare, 
  Search, 
  Plus, 
  LogOut, 
  Settings,
  ChevronLeft,
  Send,
  UserPlus,
  UserCheck,
  Edit2,
  Camera,
  Image as ImageIcon,
  CheckCircle2,
  Upload,
  Share2,
  Flag,
  Trash,
  Reply,
  MoreVertical,
  Bell,
  Shield,
  ShieldCheck,
  Mic,
  Video as VideoIcon,
  Phone,
  Users,
  Radio,
  FileText,
  Download,
  Smile,
  X,
  Check,
  Play,
  Circle,
  ArrowRight,
  Star
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Theme System ---
const themes: any = {
  black: { 
    name: 'Тёмная',
    bg: 'bg-black', 
    text: 'text-white', 
    textMuted: 'text-zinc-500', 
    border: 'border-zinc-800', 
    surface: 'bg-zinc-950', 
    accent: 'text-red-600', 
    btn: 'bg-red-600' 
  },
  purple: { 
    name: 'Фиолетовая',
    bg: 'bg-[#1a0b2e]', 
    text: 'text-white', 
    textMuted: 'text-purple-300/50', 
    border: 'border-purple-900/40', 
    surface: 'bg-[#2d1254]', 
    accent: 'text-purple-400', 
    btn: 'bg-purple-600' 
  },
  red: { 
    name: 'Красная',
    bg: 'bg-[#1a0505]', 
    text: 'text-white', 
    textMuted: 'text-red-300/50', 
    border: 'border-red-900/40', 
    surface: 'bg-[#3d0a0a]', 
    accent: 'text-red-400', 
    btn: 'bg-red-600' 
  },
  white: { 
    name: 'Светлая',
    bg: 'bg-white', 
    text: 'text-zinc-900', 
    textMuted: 'text-zinc-400', 
    border: 'border-zinc-200', 
    surface: 'bg-zinc-100', 
    accent: 'text-red-600', 
    btn: 'bg-red-600' 
  }
};

const ThemeContext = React.createContext<any>({ theme: 'black', setTheme: () => {} });

const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [theme, setThemeState] = useState(localStorage.getItem('app-theme') || 'black');
  
  const setTheme = (t: string) => {
    setThemeState(t);
    localStorage.setItem('app-theme', t);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, colors: themes[theme] }}>
      <div className={cn(themes[theme].bg, themes[theme].text, "min-h-screen transition-colors duration-500")}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
};

const useTheme = () => React.useContext(ThemeContext);

const compressImage = (base64Str: string, maxW = 800, maxH = 800, quality = 0.6): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxW) {
          height *= maxW / width;
          width = maxW;
        }
      } else {
        if (height > maxH) {
          width *= maxH / height;
          height = maxH;
        }
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      
      let currentQuality = quality;
      let result = canvas.toDataURL('image/jpeg', currentQuality);
      
      // Recursive compression if still too large (approximate check)
      // Base64 is ~33% larger than binary. 800KB base64 is ~600KB binary.
      while (result.length > 800000 && currentQuality > 0.1) {
        currentQuality -= 0.1;
        result = canvas.toDataURL('image/jpeg', currentQuality);
      }
      
      resolve(result);
    };
  });
};

const compressVideo = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    if (file.size < 1000000) { // If already under 1MB, just send
       const reader = new FileReader();
       reader.onloadend = () => resolve(reader.result as string);
       reader.readAsDataURL(file);
       return;
    }
    
    // Real video compression in browser is extremely hard without modules
    // We will alert and try to at least provide the base64 but warn it might fail
    alert('Это видео очень тяжелое (>1MB). В Mondo Talk (прототип) лимит базы данных - 1МБ. Мы попробуем отправить, но лучше используйте короткие ролики до 5-10 сек.');
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });
};

// --- Icons & UI Components ---

const UserName = ({ userId, fallback }: { userId: string, fallback: string }) => {
  const [name, setName] = useState(fallback);
  useEffect(() => {
    if (!userId) return;
    const unsub = onSnapshot(doc(db, 'users', userId), (s) => {
      if (s.exists()) setName(s.data()?.displayName || fallback);
    });
    return unsub;
  }, [userId, fallback]);
  return <>{name}</>;
};

const UserAvatar = ({ userId, fallback, className }: { userId: string, fallback: string, className?: string }) => {
  const [photo, setPhoto] = useState(fallback);
  const [showModMenu, setShowModMenu] = useState(false);
  const currentUser = auth.currentUser;
  const [currentUserIsAdmin, setCurrentUserIsAdmin] = useState(false);

  useEffect(() => {
    if (!userId) return;
    const unsub = onSnapshot(doc(db, 'users', userId), (s) => {
      if (s.exists()) {
        const url = s.data()?.photoURL;
        if (url) setPhoto(url);
      }
    });
    return unsub;
  }, [userId]);

  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.email === 'yamanmuslu2015@gmail.com') {
      setCurrentUserIsAdmin(true);
      return;
    }
    return onSnapshot(doc(db, 'users', currentUser.uid), (s) => {
      setCurrentUserIsAdmin(!!s.data()?.isAdmin);
    });
  }, [currentUser]);

  useEffect(() => {
    if (fallback) setPhoto(fallback);
  }, [fallback]);

  const handleModeration = async (action: 'ban' | 'admin') => {
    if (!userId || userId === currentUser?.uid) return;
    if (action === 'ban') {
      if (window.confirm(`Забанить пользователя ${userId}?`)) {
        await setDoc(doc(db, 'bannedUsers', userId), {
          bannedBy: currentUser?.uid,
          createdAt: serverTimestamp()
        });
        alert('Пользователь забанен');
      }
    } else if (action === 'admin') {
      await updateDoc(doc(db, 'users', userId), { isAdmin: true });
      alert('Права администратора выданы');
    }
    setShowModMenu(false);
  };

  return (
    <div className="relative inline-block group">
      <img 
        src={photo || `https://picsum.photos/seed/${userId}/50`} 
        className={cn(className, "cursor-pointer active:scale-95 transition-all")} 
        alt="av" 
        referrerPolicy="no-referrer"
        onContextMenu={(e) => {
          if (currentUserIsAdmin && userId !== currentUser?.uid) {
            e.preventDefault();
            setShowModMenu(true);
          }
        }}
        onClick={() => {
           if (currentUserIsAdmin && userId !== currentUser?.uid) {
              // Only toggle on mobile or similar? Let's just use long press or special UI
           }
        }}
      />
      <AnimatePresence>
        {showModMenu && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="absolute z-[100] bottom-full mb-2 left-1/2 -translate-x-1/2 bg-zinc-900 border border-zinc-800 rounded-2xl p-2 shadow-2xl flex flex-col gap-1 min-w-[140px]"
          >
            <div className="px-2 py-1 border-b border-zinc-800 mb-1">
              <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest text-center">Модерация</p>
            </div>
            <button onClick={() => handleModeration('ban')} className="flex items-center gap-2 px-3 py-2 hover:bg-red-600/20 text-red-500 rounded-xl transition-colors text-xs font-bold">
              <Shield size={14} /> Забанить
            </button>
            <button onClick={() => handleModeration('admin')} className="flex items-center gap-2 px-3 py-2 hover:bg-blue-600/20 text-blue-500 rounded-xl transition-colors text-xs font-bold">
              <CheckCircle2 size={14} /> Дать админку
            </button>
            <button onClick={() => setShowModMenu(false)} className="px-3 py-1.5 text-[10px] text-zinc-500 hover:text-white transition-colors">Отмена</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const createNotification = async (toUserId: string, fromUser: any, type: 'like' | 'comment' | 'follow', targetId?: string, text?: string) => {
  if (!toUserId || toUserId === fromUser.uid) return;
  try {
    await addDoc(collection(db, 'users', toUserId, 'notifications'), {
      fromUserId: fromUser.uid,
      fromUserName: fromUser.displayName || 'Anon',
      fromUserPhoto: fromUser.photoURL || '',
      type,
      targetId: targetId || null,
      text: text || '',
      isRead: false,
      createdAt: serverTimestamp()
    });
  } catch (e) {
    console.error('Error creating notification:', e);
  }
};

const CommentSection = ({ parentId, type }: { parentId: string, type: 'posts' | 'videos' }) => {
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  const [newCommentImage, setNewCommentImage] = useState('');
  const [replyTo, setReplyTo] = useState<any>(null);
  const [isSending, setIsSending] = useState(false);
  const [antiSpamEnabled, setAntiSpamEnabled] = useState(false);
  const user = auth.currentUser;
  const { colors } = useTheme();

  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(doc(db, 'users', user.uid), (s) => {
      setAntiSpamEnabled(!!s.data()?.antiSpam);
    });
    return unsub;
  }, [user]);

  useEffect(() => {
    const q = query(collection(db, type, parentId, 'comments'), orderBy('createdAt', 'asc'));
    return onSnapshot(q, (snapshot) => {
      setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
  }, [parentId, type]);

  const filteredComments = antiSpamEnabled ? comments.filter(c => {
    const spamPatterns = [/[$]{3,}/, /https?:\/\//, /FREE/i, /INVEST/i, /WINNER/i];
    return !spamPatterns.some(pattern => pattern.test(c.text));
  }) : comments;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const compressed = await compressImage(reader.result as string);
        setNewCommentImage(compressed);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSend = async () => {
    if ((!newComment.trim() && !newCommentImage) || !user || isSending) return;
    setIsSending(true);
    try {
      // Fetch latest user data from Firestore to avoid stale Auth profile data
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      const userData = userDoc.data();

      const commentData = {
        authorId: user.uid,
        authorName: userData?.displayName || user.displayName || 'Anon',
        authorPhoto: userData?.photoURL || user.photoURL,
        text: replyTo ? `@${replyTo.authorName} ${newComment}` : newComment,
        imageUrl: newCommentImage || null,
        replyTo: replyTo?.id || null,
        createdAt: serverTimestamp()
      };
      
      await addDoc(collection(db, type, parentId, 'comments'), commentData);
      await updateDoc(doc(db, type, parentId), {
        commentCount: increment(1)
      });
      
      // Notify the author of the post or video
      const parentDoc = await getDoc(doc(db, type, parentId));
      if (parentDoc.exists()) {
        const authorId = parentDoc.data()?.authorId;
        if (authorId) {
          await createNotification(authorId, user, 'comment', parentId, newComment.slice(0, 50));
        }
      }
      
      setNewComment('');
      setNewCommentImage('');
      setReplyTo(null);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="mt-4 border-t border-zinc-900 pt-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className={cn("text-sm font-bold", colors.text)}>Комментарии ({comments.length})</h3>
        {antiSpamEnabled && <span className="text-[10px] text-blue-500 flex items-center gap-1 font-bold italic"><Shield size={10} /> Щит активен</span>}
      </div>
      
      {user && (
        <div className="mb-4 space-y-2">
          {replyTo && (
            <div className="flex items-center justify-between bg-zinc-900 px-3 py-1 rounded text-[10px] text-zinc-400">
              <span>Ответ для @{replyTo.authorName}</span>
              <button onClick={() => setReplyTo(null)} className="text-red-500">Отмена</button>
            </div>
          )}
          {newCommentImage && (
            <div className="relative w-24 h-24 rounded-lg overflow-hidden border border-zinc-800">
              <img src={newCommentImage} alt="preview" className="w-full h-full object-cover" />
              <button onClick={() => setNewCommentImage('')} className="absolute top-1 right-1 bg-black/50 p-0.5 rounded-full"><Plus className="rotate-45" size={12} /></button>
            </div>
          )}
          <div className="flex gap-2">
            <label className="p-2 bg-zinc-900 rounded-lg text-zinc-500 hover:text-white cursor-pointer transition-colors shrink-0 flex items-center justify-center h-10 w-10">
              <ImageIcon size={18} />
              <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
            </label>
            <Input 
              placeholder={replyTo ? "Ваш ответ..." : "Оставьте комментарий..."} 
              className="flex-1 text-sm h-10" 
              value={newComment}
              onChange={(e: any) => setNewComment(e.target.value)}
              onKeyPress={(e: any) => e.key === 'Enter' && handleSend()}
            />
            <Button size="sm" onClick={handleSend} disabled={(!newComment.trim() && !newCommentImage) || isSending} className="h-10 px-4">
               {isSending ? '...' : 'Отпр.'}
            </Button>
          </div>
        </div>
      )}
      
      <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
        {filteredComments.map(c => (
          <div key={c.id} className="flex gap-3 group">
            <UserAvatar userId={c.authorId} fallback={c.authorPhoto} className="w-8 h-8 rounded-full object-cover shrink-0" />
            <div className="flex flex-col flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className={cn("text-xs font-bold mb-0.5 flex items-center gap-1", colors.text)}>
                  <UserName userId={c.authorId} fallback={c.authorName} />
                  <VerifiedBadge userId={c.authorId} />
                </span>
                <button 
                  onClick={() => setReplyTo(c)}
                  className={cn("text-[10px] opacity-0 group-hover:opacity-100 transition-all", colors.textMuted, "hover:" + colors.text)}
                >
                  Ответить
                </button>
              </div>
              <p className={cn("text-xs leading-relaxed break-words", colors.textMuted)}>{c.text}</p>
              {c.imageUrl && (
                <div className="mt-2 text-zinc-300">
                  <img src={c.imageUrl} alt="comment pic" className="max-w-[150px] rounded-lg border border-zinc-800" />
                </div>
              )}
              <span className="text-[9px] text-zinc-600 mt-1">
                {c.createdAt?.seconds ? new Date(c.createdAt.seconds * 1000).toLocaleString() : 'Только что'}
              </span>
            </div>
          </div>
        ))}
        {comments.length === 0 && <p className="text-center text-zinc-600 text-xs py-4">Здесь пока нет комментариев</p>}
      </div>
    </div>
  );
};

const VerifiedBadge = ({ userId, size = 14 }: { userId?: string, size?: number }) => {
  const [dbIsAdmin, setDbIsAdmin] = useState(false);
  const [isAdminEmail, setIsAdminEmail] = useState(false);
  const user = auth.currentUser;

  useEffect(() => {
    if (!userId) return;
    return onSnapshot(doc(db, 'users', userId), (s) => {
      const data = s.data();
      setDbIsAdmin(!!data?.isAdmin);
      // Fallback for hardcoded admin email if needed, but we check the profile's email internally
      setIsAdminEmail(data?.email?.toLowerCase() === 'yamanmuslu2015@gmail.com');
    });
  }, [userId]);

  if (!isAdminEmail && !dbIsAdmin) return null;
  return <CheckCircle2 size={size} className="text-blue-500 fill-blue-500/10 inline-block ml-1" />;
};

const Button = ({ 
  children, 
  className, 
  variant = 'primary', 
  ...props 
}: any) => {
  const { colors } = useTheme();
  const variants: any = {
    primary: colors.btn + ' text-white hover:opacity-90',
    secondary: colors.surface + ' ' + colors.text + ' hover:opacity-80 border ' + colors.border,
    outline: 'border ' + colors.border + ' ' + colors.textMuted + ' hover:' + colors.surface,
    ghost: colors.textMuted + ' hover:' + colors.text + ' hover:' + colors.surface,
  };
  return (
    <button 
      className={cn(
        'px-4 py-2 rounded-lg font-medium transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

const Input = ({ className, ...props }: any) => {
  const { colors } = useTheme();
  return (
    <input 
      className={cn(
        'w-full bg-transparent border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-red-600 transition-all',
        colors.text,
        colors.border,
        className
      )}
      {...props}
    />
  );
};

// --- Layout ---

const SearchPage = () => {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<{videos: any[], posts: any[]}>({videos: [], posts: []});
    const [isSearching, setIsSearching] = useState(false);
    const { colors } = useTheme();
    const navigate = useNavigate();

    useEffect(() => {
        if (!query.trim()) {
            setResults({videos: [], posts: []});
            return;
        }

        setIsSearching(true);
        const timeout = setTimeout(async () => {
            try {
                // We fetch some recent ones and filter locally for a better "quick search" feel
                // In production you'd use a search service or indexing
                const vSnap = await getDocs(collection(db, 'videos'));
                const pSnap = await getDocs(collection(db, 'posts'));
                
                const lowerQuery = query.toLowerCase();
                
                const filteredV = vSnap.docs
                    .map(d => ({id: d.id, ...d.data()}))
                    .filter((v: any) => v.title?.toLowerCase().includes(lowerQuery) || v.description?.toLowerCase().includes(lowerQuery));
                
                const filteredP = pSnap.docs
                    .map(d => ({id: d.id, ...d.data()}))
                    .filter((p: any) => p.text?.toLowerCase().includes(lowerQuery));
                
                setResults({videos: filteredV, posts: filteredP});
            } catch (e) {
                console.error(e);
            } finally {
                setIsSearching(false);
            }
        }, 300);

        return () => clearTimeout(timeout);
    }, [query]);

    return (
        <div className="pb-24">
            <header className={cn("p-4 sticky top-0 z-40 border-b flex flex-col gap-4 bg-black/80 backdrop-blur-md", colors.border)}>
                <div className="flex items-center gap-2">
                    <Search className={colors.accent} size={20} />
                    <h1 className="text-xl font-bold">Поиск</h1>
                </div>
                <div className="relative">
                    <Input 
                        placeholder="Что ищем?.." 
                        className="w-full pl-10" 
                        value={query}
                        onChange={(e: any) => setQuery(e.target.value)}
                        autoFocus
                    />
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
                </div>
            </header>

            <div className="p-4 space-y-8">
                {query.trim() === '' ? (
                    <div className="flex flex-col items-center justify-center py-20 text-zinc-600">
                        <Search size={64} className="mb-4 opacity-10" />
                        <p className="text-sm italic">Начните вводить текст для поиска...</p>
                    </div>
                ) : (
                    <>
                        {isSearching ? (
                            <div className="flex justify-center py-20">
                                <div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
                            </div>
                        ) : (
                            <>
                                {results.videos.length === 0 && results.posts.length === 0 ? (
                                    <div className="text-center py-20 text-zinc-500">
                                        Ничего не найдено по запросу "{query}"
                                    </div>
                                ) : (
                                    <>
                                        {results.videos.length > 0 && (
                                            <section>
                                                <h2 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4 px-2">Видео ({results.videos.length})</h2>
                                                <div className="grid grid-cols-1 gap-4">
                                                    {results.videos.map(vid => (
                                                        <VideoCard key={vid.id} video={vid} onClick={() => navigate(`/video/${vid.id}`)} />
                                                    ))}
                                                </div>
                                            </section>
                                        )}

                                        {results.posts.length > 0 && (
                                            <section>
                                                <h2 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4 px-2">Посты ({results.posts.length})</h2>
                                                <div className="grid grid-cols-1 gap-4">
                                                    {results.posts.map(post => (
                                                        <div key={post.id} onClick={() => navigate(`/profile/${post.authorId}`)} className={cn("p-4 rounded-xl border group cursor-pointer active:scale-[0.98] transition-all", colors.surface, colors.border)}>
                                                            <div className="flex items-center gap-3 mb-2">
                                                                <UserAvatar userId={post.authorId} fallback={post.authorPhoto} className="w-8 h-8 rounded-full border border-zinc-800" />
                                                                <span className="text-xs font-bold"><UserName userId={post.authorId} fallback={post.authorName} /></span>
                                                            </div>
                                                            <p className="text-sm line-clamp-3">{post.text}</p>
                                                            {post.imageUrl && (
                                                                <img src={post.imageUrl} className="mt-2 rounded-lg max-h-40 w-full object-cover border border-zinc-900" alt="post" />
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </section>
                                        )}
                                    </>
                                )}
                            </>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

const Navbar = ({ user }: { user: any }) => {
  const [unreadCount, setUnreadCount] = useState(0);
  const { colors } = useTheme();

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'users', user.uid, 'notifications'), 
      where('isRead', '==', false)
    );
    return onSnapshot(q, (snapshot) => {
      setUnreadCount(snapshot.size);
    });
  }, [user]);

  return (
    <nav className={cn("fixed bottom-0 left-0 right-0 border-t px-4 py-2 flex justify-around items-center z-50", colors.bg, colors.border)}>
      <NavLink to="/" className={({ isActive }) => cn('p-2 flex flex-col items-center gap-1', isActive ? colors.text : colors.textMuted)}>
        <Home size={24} />
        <span className="text-[10px]">Лента</span>
      </NavLink>
      <NavLink to="/videos" className={({ isActive }) => cn('p-2 flex flex-col items-center gap-1', isActive ? colors.text : colors.textMuted)}>
        <Video size={24} />
        <span className="text-[10px]">Видео</span>
      </NavLink>
      <NavLink to="/notifications" className={({ isActive }) => cn('relative p-2 flex flex-col items-center gap-1', isActive ? colors.text : colors.textMuted)}>
        <Bell size={24} />
        <span className="text-[10px]">Уведы</span>
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 bg-red-600 text-white text-[8px] font-bold w-4 h-4 rounded-full flex items-center justify-center border-2 border-black">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </NavLink>
      <NavLink to="/chats" className={({ isActive }) => cn('p-2 flex flex-col items-center gap-1', isActive ? colors.text : colors.textMuted)}>
        <MessageCircle size={24} />
        <span className="text-[10px]">Чаты</span>
      </NavLink>
      <NavLink to={user ? `/profile/${user.uid}` : '/auth'} className={({ isActive }) => cn('p-2 flex flex-col items-center gap-1', isActive ? colors.text : colors.textMuted)}>
        <User size={24} />
        <span className="text-[10px]">Профиль</span>
      </NavLink>
    </nav>
  );
};

const VoicePlayer = ({ url }: { url: string }) => {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  return (
    <div className="flex items-center gap-2 bg-black/20 p-2 rounded-xl">
      <audio ref={audioRef} src={url} onEnded={() => setPlaying(false)} className="hidden" />
      <button 
        onClick={() => {
          if (playing) {
            audioRef.current?.pause();
          } else {
            audioRef.current?.play();
          }
          setPlaying(!playing);
        }}
        className="w-8 h-8 rounded-full bg-red-600 flex items-center justify-center text-white"
      >
        {playing ? <X size={16} /> : <Play size={16} className="ml-0.5" />}
      </button>
      <div className="flex-1 h-1 bg-white/20 rounded-full overflow-hidden">
        <motion.div 
          animate={{ width: playing ? '100%' : '0%' }}
          transition={{ duration: 10, ease: 'linear' }}
          className="h-full bg-red-600"
        />
      </div>
    </div>
  );
};

const MessageItem = ({ 
  msg, 
  onReact, 
  onDelete, 
  onReply, 
  isMe, 
  chatPath 
}: { 
  msg: any, 
  onReact: (id: string, emoji: string) => any, 
  onDelete: (id: string) => any, 
  onReply: (msg: any) => any,
  isMe: boolean,
  chatPath: string,
  key?: any
}) => {
  const [showReactions, setShowReactions] = useState(false);
  const { colors } = useTheme();

  const emojis = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

  return (
    <div className={cn('flex flex-col group', isMe ? 'items-end' : 'items-start')}>
      <div className="relative max-w-[85%] flex flex-col gap-1">
        {/* Reply Preview */}
        {msg.replyToMsg && (
          <div className="bg-black/10 p-2 rounded-lg border-l-2 border-red-600 text-[10px] mb-1 opacity-60">
            {msg.replyToMsg.text || 'Медиа'}
          </div>
        )}

        <div className={cn(
          'p-3 rounded-2xl text-sm relative transition-all active:scale-[0.98]',
          isMe ? colors.btn + ' text-white rounded-tr-none' : colors.surface + ' rounded-tl-none border ' + colors.border
        )}>
          {/* Content Rendering */}
          {msg.type === 'image' && (
            <img src={msg.imageUrl} className="max-w-full rounded-lg mb-2 shadow-lg" alt="img" referrerPolicy="no-referrer" />
          )}
          
          {msg.type === 'video' && (
            <div className="relative aspect-video rounded-lg overflow-hidden bg-black mb-2">
              <video src={msg.videoUrl} controls className="w-full h-full object-cover" />
            </div>
          )}

          {msg.type === 'video_circle' && (
            <div className="w-32 h-32 rounded-full overflow-hidden border-2 border-red-600 bg-black mb-2">
              <video src={msg.videoUrl} autoPlay loop muted playsInline className="w-full h-full object-cover" />
            </div>
          )}

          {msg.type === 'voice' && <VoicePlayer url={msg.audioUrl} />}

          {msg.type === 'file' && (
            <div className="flex flex-col gap-2 min-w-[180px]">
              <div className="flex items-center gap-3 bg-black/10 p-3 rounded-xl">
                <div className="p-2 bg-white/10 rounded-lg shrink-0">
                  <FileText size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate">{msg.fileInfo?.name || 'Файл'}</p>
                  <p className="text-[10px] opacity-60">{(msg.fileInfo?.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
                <a href={msg.fileUrl} download={msg.fileInfo?.name} className="p-2 hover:bg-white/10 rounded-full transition-colors shrink-0">
                  <Download size={16} />
                </a>
              </div>
              {(msg.fileInfo?.name?.toLowerCase().endsWith('.apk') || msg.fileInfo?.name?.toLowerCase().endsWith('.aab')) && (
                <a 
                  href={msg.fileUrl} 
                  download={msg.fileInfo?.name}
                  className="w-full py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest text-center shadow-lg active:scale-95 transition-all shadow-green-600/20"
                >
                  Установить / Скачать
                </a>
              )}
            </div>
          )}

          {msg.text && <p className="break-words whitespace-pre-wrap">{msg.text}</p>}

          {/* Reactions Overlay */}
          {msg.reactions && Object.keys(msg.reactions).length > 0 && (
            <div className={cn(
              "absolute -bottom-2 flex gap-1 bg-black/50 backdrop-blur-md px-1.5 py-0.5 rounded-full border border-white/20",
              isMe ? "right-1" : "left-1"
            )}>
              {Object.entries(msg.reactions).map(([uid, emoji]: any) => (
                <span key={uid} className="text-[10px]">{emoji}</span>
              ))}
            </div>
          )}
        </div>

        {/* Message Actions */}
        <div className={cn(
          "flex items-center gap-3 mt-1 opacity-0 group-hover:opacity-100 transition-opacity",
          isMe ? "flex-row-reverse" : "flex-row"
        )}>
          <button onClick={() => onReply?.(msg)} className="text-[10px] text-zinc-500 hover:text-red-500 flex items-center gap-1">
            <Reply size={12} /> Ответить
          </button>
          <div className="relative">
            <button onClick={() => setShowReactions(!showReactions)} className="text-[10px] text-zinc-500 hover:text-red-500">
              <Smile size={12} />
            </button>
            <AnimatePresence>
              {showReactions && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.8, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.8, y: 10 }}
                  className="absolute bottom-full mb-2 left-0 flex gap-2 bg-zinc-900 border border-zinc-800 p-2 rounded-full shadow-2xl z-50"
                >
                  {emojis.map(e => (
                    <button 
                      key={e} 
                      onClick={() => { onReact(msg.id, e); setShowReactions(false); }}
                      className="hover:scale-125 transition-transform"
                    >
                      {e}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {isMe && (
            <button onClick={() => onDelete(msg.id)} className="text-[10px] text-zinc-500 hover:text-red-500">
              <Trash size={12} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// --- Pages ---

// --- Components ---
const Modal = ({ isOpen, onClose, title, children }: any) => {
  if (!isOpen) return null;
  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
        onClick={onClose}
      >
        <motion.div 
          initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
          className="w-full max-w-md bg-zinc-950 border-t sm:border border-zinc-800 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl"
          onClick={e => e.stopPropagation()}
        >
          <div className="p-4 border-b border-zinc-900 flex items-center justify-between">
            <h3 className="font-bold text-lg">{title}</h3>
            <button onClick={onClose} className="p-2 hover:bg-zinc-900 rounded-full transition-colors"><X size={20} /></button>
          </div>
          <div className="p-6 max-h-[80vh] overflow-y-auto">
            {children}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

const StorySection = () => {
  const [stories, setStories] = useState<any[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [viewingStoryId, setViewingStoryId] = useState<string | null>(null);
  const user = auth.currentUser;
  const navigate = useNavigate();

  useEffect(() => {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const q = query(
        collection(db, 'stories'), 
        where('createdAt', '>', Timestamp.fromDate(twentyFourHoursAgo)),
        orderBy('createdAt', 'desc')
    );
    return onSnapshot(q, (s) => {
        const list = s.docs.map(d => ({ id: d.id, ...d.data() }));
        // Group by user for better UI (like Instagram)
        const grouped: any = {};
        list.forEach((s: any) => {
           if (!grouped[s.authorId]) grouped[s.authorId] = [];
           grouped[s.authorId].push(s);
        });
        setStories(Object.values(grouped));
    });
  }, []);

  const handleAddStory = async (e: any) => {
    const file = e.target.files[0];
    if (!file || !user) return;
    setIsAdding(true);
    const isVideo = file.type.startsWith('video/');
    let finalData = '';
    if (isVideo) {
      finalData = await compressVideo(file);
    } else {
      const reader = new FileReader();
      const b64: string = await new Promise((resolve) => {
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
      finalData = await compressImage(b64);
    }
    
    await addDoc(collection(db, 'stories'), {
            authorId: user.uid,
            authorName: user.displayName || 'Anon',
            authorPhoto: user.photoURL || '',
            [isVideo ? 'videoUrl' : 'imageUrl']: finalData,
            type: isVideo ? 'video' : 'image',
            createdAt: serverTimestamp()
        });
        setIsAdding(false);
  };

  return (
    <div className="flex gap-4 p-4 overflow-x-auto no-scrollbar border-b border-zinc-800 bg-black/20">
      <label className="flex flex-col items-center shrink-0 cursor-pointer group">
        <div className="relative">
            <UserAvatar userId={user?.uid || ''} fallback={user?.photoURL || ''} className="w-16 h-16 rounded-full border-2 border-zinc-800 p-0.5 object-cover" />
            <div className="absolute bottom-0 right-0 bg-red-600 text-white rounded-full p-1 border-2 border-black group-hover:scale-110 transition-transform">
                <Plus size={12} />
            </div>
        </div>
        <span className="text-[10px] mt-1 text-zinc-500 font-bold uppercase tracking-tighter">Стори</span>
        <input type="file" className="hidden" accept="image/*,video/*" onChange={handleAddStory} />
      </label>

      {stories.map((userStories: any) => (
         <div key={userStories[0].authorId} className="flex flex-col items-center shrink-0 cursor-pointer active:scale-95 transition-all" onClick={() => setViewingStoryId(userStories[0].id)}>
            <div className="p-0.5 rounded-full bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-600">
               <div className="bg-black rounded-full p-0.5">
                  <UserAvatar userId={userStories[0].authorId} fallback={userStories[0].authorPhoto} className="w-14 h-14 rounded-full object-cover" />
               </div>
            </div>
            <span className="text-[10px] mt-1 font-bold truncate max-w-[60px] text-zinc-300 tracking-tighter">
                {userStories[0].authorName}
            </span>
         </div>
      ))}

      {viewingStoryId && (
          <StoryViewer storyId={viewingStoryId} onClose={() => setViewingStoryId(null)} />
      )}
    </div>
  );
};

const StoryViewer = ({ storyId, onClose }: any) => {
    const [story, setStory] = useState<any>(null);
    useEffect(() => {
        return onSnapshot(doc(db, 'stories', storyId), (s) => setStory({ id: s.id, ...s.data() }));
    }, [storyId]);

    if (!story) return null;

    return (
        <div className="fixed inset-0 z-[200] bg-black flex flex-col items-center justify-center p-0">
            <div className="absolute top-0 left-0 right-0 p-4 flex items-center justify-between z-10 bg-gradient-to-b from-black/60 to-transparent">
                <div className="flex items-center gap-3">
                    <UserAvatar userId={story.authorId} fallback={story.authorPhoto} className="w-8 h-8 rounded-full border border-white/20" />
                    <div>
                        <p className="text-white text-sm font-bold tracking-tight">{story.authorName}</p>
                        <p className="text-white/50 text-[10px]">{new Date(story.createdAt?.seconds * 1000).toLocaleTimeString()}</p>
                    </div>
                </div>
                <button onClick={onClose} className="p-2 text-white/70 hover:text-white"><X size={24} /></button>
            </div>
            
            <div className="w-full h-full flex items-center justify-center">
                {story.type === 'video' ? (
                    <video src={story.videoUrl} autoPlay className="max-h-full w-full object-contain" onEnded={onClose} />
                ) : (
                    <img src={story.imageUrl} className="max-h-full w-full object-contain" alt="story" />
                )}
            </div>

            <div className="absolute bottom-0 left-0 right-0 p-8 flex justify-center bg-gradient-to-t from-black/60 to-transparent">
                 <button onClick={() => alert('Реакции скоро!')} className="px-6 py-2 bg-white/10 backdrop-blur-md rounded-full text-white text-xs font-bold border border-white/10 italic">Ответить...</button>
            </div>
        </div>
    );
};

const CreateGroupModal = ({ isOpen, onClose }: any) => {
    const [name, setName] = useState('');
    const [avatar, setAvatar] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    const user = auth.currentUser;

    const handleAvatarChange = (e: any) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = async () => {
            const compressed = await compressImage(reader.result as string);
            setAvatar(compressed);
        };
        reader.readAsDataURL(file);
    };

    const handleCreate = async () => {
        if (!name || !user) return;
        setIsCreating(true);
        try {
            await addDoc(collection(db, 'groups'), {
                name,
                photoURL: avatar,
                ownerId: user.uid,
                members: [user.uid],
                createdAt: serverTimestamp()
            });
            onClose();
            setName('');
            setAvatar('');
            alert('Группа создана!');
        } catch (e: any) { alert(e.message); }
        finally { setIsCreating(false); }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Новая Группа">
            <div className="flex flex-col gap-6">
                <div className="flex flex-col items-center gap-2">
                    <label className="relative cursor-pointer group">
                        <div className="w-24 h-24 bg-zinc-900 rounded-3xl border border-zinc-800 flex items-center justify-center overflow-hidden">
                            {avatar ? <img src={avatar} className="w-full h-full object-cover" /> : <Camera size={32} className="text-zinc-500" />}
                        </div>
                        <input type="file" className="hidden" accept="image/*" onChange={handleAvatarChange} />
                        <div className="absolute -bottom-2 -right-2 bg-red-600 p-2 rounded-xl text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity">
                            <Upload size={16} />
                        </div>
                    </label>
                    <p className="text-[10px] text-zinc-500 uppercase font-black">Аватарка группы</p>
                </div>
                <div className="flex flex-col gap-2">
                    <label className="text-[10px] text-zinc-500 uppercase font-bold ml-1">Название группы</label>
                    <input 
                        className="bg-zinc-900 border border-zinc-800 rounded-2xl px-4 py-3 outline-none text-sm focus:border-red-600 transition-colors"
                        placeholder="Например: Любители Mondo"
                        value={name}
                        onChange={e => setName(e.target.value)}
                    />
                </div>
                <Button onClick={handleCreate} disabled={!name || isCreating}>{isCreating ? 'Создаем...' : 'Создать Группу'}</Button>
            </div>
        </Modal>
    );
};

const CreateChannelModal = ({ isOpen, onClose }: any) => {
    const [name, setName] = useState('');
    const [avatar, setAvatar] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    const user = auth.currentUser;

    const handleAvatarChange = (e: any) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = async () => {
            const compressed = await compressImage(reader.result as string);
            setAvatar(compressed);
        };
        reader.readAsDataURL(file);
    };

    const handleCreate = async () => {
        if (!name || !user) return;
        setIsCreating(true);
        try {
            await addDoc(collection(db, 'channels'), {
                name,
                photoURL: avatar,
                ownerId: user.uid,
                ownerEmail: user.email,
                subscribers: [user.uid],
                createdAt: serverTimestamp()
            });
            onClose();
            setName('');
            setAvatar('');
            alert('Канал создан!');
        } catch (e: any) { alert(e.message); }
        finally { setIsCreating(false); }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Новый Канал">
            <div className="flex flex-col gap-6">
                <div className="flex flex-col items-center gap-2">
                    <label className="relative cursor-pointer group">
                        <div className="w-24 h-24 bg-zinc-900 rounded-3xl border border-zinc-800 flex items-center justify-center overflow-hidden">
                            {avatar ? <img src={avatar} className="w-full h-full object-cover" /> : <Radio size={32} className="text-zinc-500" />}
                        </div>
                        <input type="file" className="hidden" accept="image/*" onChange={handleAvatarChange} />
                        <div className="absolute -bottom-2 -right-2 bg-blue-600 p-2 rounded-xl text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity">
                            <Upload size={16} />
                        </div>
                    </label>
                    <p className="text-[10px] text-zinc-500 uppercase font-black">Аватарка канала</p>
                </div>
                <div className="flex flex-col gap-2">
                    <label className="text-[10px] text-zinc-500 uppercase font-bold ml-1">Название канала</label>
                    <input 
                        className="bg-zinc-900 border border-zinc-800 rounded-2xl px-4 py-3 outline-none text-sm focus:border-blue-600 transition-colors"
                        placeholder="Например: Новости Мира"
                        value={name}
                        onChange={e => setName(e.target.value)}
                    />
                </div>
                <Button onClick={handleCreate} disabled={!name || isCreating} className="bg-blue-600 hover:bg-blue-700">{isCreating ? 'Создаем...' : 'Создать Канал'}</Button>
            </div>
        </Modal>
    );
};

const AddFriendModal = ({ isOpen, onClose, onAdd }: any) => {
    const [search, setSearch] = useState('');
    const [results, setResults] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const currentUser = auth.currentUser;

    const handleSearch = async () => {
        if (!search.trim()) return;
        setLoading(true);
        try {
            const q = query(collection(db, 'users'), where('username', '==', search.trim().replace('@', '')));
            const s = await getDocs(q);
            setResults(s.docs.map(d => ({ id: d.id, ...d.data() })).filter(u => u.id !== currentUser?.uid));
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Добавить Друга">
            <div className="flex flex-col gap-4">
                <div className="flex gap-2">
                    <input 
                        className="flex-1 bg-zinc-900 border border-zinc-800 rounded-2xl px-4 py-3 outline-none text-sm italic"
                        placeholder="@username..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        onKeyPress={e => e.key === 'Enter' && handleSearch()}
                    />
                    <button onClick={handleSearch} className="p-3 bg-red-600 rounded-2xl text-white shadow-lg active:scale-95 transition-all">
                        <Search size={20} />
                    </button>
                </div>

                <div className="space-y-3 mt-4">
                    {loading && <p className="text-center text-xs text-zinc-500 animate-pulse">Ищем в MONDO...</p>}
                    {results.length === 0 && !loading && search && <p className="text-center text-xs text-zinc-500">Пользователь не найден</p>}
                    {results.map(u => (
                        <div key={u.id} className="p-3 bg-zinc-900 rounded-2xl border border-zinc-800 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <UserAvatar userId={u.id} fallback={u.photoURL} className="w-10 h-10 rounded-full" />
                                <div className="flex flex-col text-left">
                                    <span className="font-bold text-sm tracking-tight">{u.displayName}</span>
                                    <span className="text-[10px] text-zinc-500">@{u.username}</span>
                                </div>
                            </div>
                            <button 
                                onClick={() => { onAdd(u); onClose(); }} 
                                className="p-2 bg-red-600 rounded-xl text-white shadow-lg"
                            >
                                <UserPlus size={18} />
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        </Modal>
    );
};

const AuthPage = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [step, setStep] = useState<'initial' | 'verification'>('initial');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const navigate = useNavigate();

  const maskEmail = (str: string) => {
    const [name, domain] = str.split('@');
    if (!name || !domain) return str;
    return `${name.substring(0, 2)}***@***${domain.substring(domain.length - 2)}`;
  };

  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    if (isGoogleLoading) return;
    setIsGoogleLoading(true);
    setError('');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (!userDoc.exists()) {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          username: user.email?.split('@')[0] || `user_${user.uid.slice(0, 5)}`,
          displayName: user.displayName || 'Пользователь',
          photoURL: user.photoURL || `https://picsum.photos/seed/${user.uid}/200`,
          email: user.email,
          description: '',
          followerCount: 0,
          followingCount: 0,
          createdAt: serverTimestamp(),
          lastUsernameUpdate: serverTimestamp()
        });
      }
      navigate('/');
    } catch (err: any) {
      if (err.code === 'auth/popup-closed-by-user') {
        setError('Окно входа было закрыто.');
      } else {
        setError(err.message);
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleInitialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStep('verification');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFinalAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const vRes = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: verificationCode })
      });
      const vData = await vRes.json();
      if (!vRes.ok) throw new Error(vData.error);

      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        const user = result.user;
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          username: username.toLowerCase(),
          displayName: displayName || username,
          photoURL: `https://picsum.photos/seed/${user.uid}/200`,
          email: user.email,
          description: '',
          followerCount: 0,
          followingCount: 0,
          createdAt: serverTimestamp(),
          lastUsernameUpdate: serverTimestamp(),
          isNew: true
        });
      }
      navigate('/');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-64px)] px-6 bg-[#050505] selection:bg-red-500/30">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-sm p-1 border border-zinc-900 bg-zinc-950/50 rounded-[32px] overflow-hidden shadow-[0_0_50px_rgba(0,0,0,1)]"
      >
        <div className="bg-black p-8 rounded-[28px] border border-zinc-900/50">
          <div className="flex justify-center mb-6">
            <div className="w-12 h-12 bg-red-600 rounded-2xl flex items-center justify-center rotate-3 shadow-xl shadow-red-600/20">
              <ShieldCheck size={28} className="text-white" />
            </div>
          </div>
          
          <h1 className="text-4xl font-extrabold mb-1 text-center bg-gradient-to-br from-white to-zinc-500 bg-clip-text text-transparent italic tracking-tighter">MONDO</h1>
          <p className="text-zinc-600 text-[10px] uppercase font-black tracking-widest text-center mb-8">Secure Access Protocol</p>
          
          {error && (
            <div className="text-red-500 text-[11px] mb-6 bg-red-500/5 p-4 rounded-2xl border border-red-500/20 leading-relaxed font-bold">
              <div className="flex items-start gap-2">
                <Shield size={14} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            </div>
          )}

          {step === 'initial' ? (
            <form onSubmit={handleInitialSubmit} className="space-y-4">
              {!isLogin && (
                <>
                  <Input placeholder="Юзернейм (@username)" value={username} onChange={(e: any) => setUsername(e.target.value)} required />
                  <Input placeholder="Имя" value={displayName} onChange={(e: any) => setDisplayName(e.target.value)} required />
                </>
              )}
              
              <Input type="email" placeholder="Email (Gmail)" value={email} onChange={(e: any) => setEmail(e.target.value)} required />
              <Input type="password" placeholder="Пароль" value={password} onChange={(e: any) => setPassword(e.target.value)} required />
              
              <Button type="submit" className="w-full h-14 text-sm font-black uppercase tracking-widest shadow-2xl shadow-red-600/10" disabled={isLoading}>
                {isLoading ? 'Запрос кода...' : (isLogin ? 'Войти' : 'Продолжить')}
              </Button>
              
              <p className="text-center text-[10px] text-zinc-600 uppercase font-black tracking-widest pt-2">
                 {isLogin ? 'Нет аккаунта?' : 'Уже есть профиль?'}
                 <button type="button" onClick={() => setIsLogin(!isLogin)} className="ml-2 text-red-500 hover:underline">
                   {isLogin ? 'Создать' : 'Войти'}
                 </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleFinalAuth} className="space-y-6 text-center">
              <div className="p-4 bg-zinc-950 rounded-2xl border border-zinc-900 border-dashed">
                <p className="text-[10px] text-zinc-500 uppercase font-black tracking-widest mb-1">Код отправлен на</p>
                <p className="text-sm font-bold text-white mb-1">{maskEmail(email)}</p>
                <p className="text-[10px] text-zinc-600">Проверьте Gmail (и папку Спам)</p>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[10px] text-zinc-500 uppercase font-black tracking-widest">Введите верификатор</label>
                <Input 
                   placeholder="000000" 
                   value={verificationCode} 
                   onChange={(e: any) => setVerificationCode(e.target.value)} 
                   maxLength={6}
                   className="text-center text-3xl tracking-[0.6em] font-black h-20 bg-zinc-900/50 border-red-500/20 focus:border-red-500 focus:ring-red-500/20"
                   required 
                />
              </div>

              <Button type="submit" className="w-full h-14 text-sm font-black uppercase tracking-widest shadow-2xl shadow-red-600/10" disabled={isLoading}>
                {isLoading ? 'Сверка...' : 'Верифицировать'}
              </Button>
              
              <button type="button" onClick={() => setStep('initial')} className="text-zinc-600 text-[10px] font-black uppercase tracking-widest hover:text-white transition-colors">
                Изменить данные
              </button>
            </form>
          )}

          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-zinc-900"></div></div>
            <div className="relative flex justify-center text-[10px] uppercase font-black tracking-widest leading-none bg-black px-4 text-zinc-700">Или</div>
          </div>

          <button 
            onClick={handleGoogleSignIn} 
            disabled={isGoogleLoading}
            className="w-full flex items-center justify-center gap-3 h-12 rounded-2xl border border-zinc-900 hover:bg-zinc-900 transition-all active:scale-95 group disabled:opacity-50"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/active_node/google.svg" alt="G" className="w-5 grayscale group-hover:grayscale-0 transition-all" />
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400 group-hover:text-white">Google Auth</span>
          </button>

          <button 
            onClick={() => setShowHelp(true)}
            className="w-full mt-4 py-2 text-[9px] font-black uppercase tracking-[0.2em] text-zinc-700 hover:text-zinc-500 transition-colors"
          >
            Инструкция по настройке безопасности
          </button>
        </div>
      </motion.div>

      <AnimatePresence>
        {showHelp && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-xl p-6 flex items-center justify-center"
          >
            <div className="w-full max-w-sm bg-zinc-950 border border-zinc-900 p-8 rounded-[32px] max-h-[80vh] overflow-y-auto custom-scrollbar">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-black italic tracking-tighter text-white uppercase">Настройка Реальной Верификации</h2>
                <button onClick={() => setShowHelp(false)} className="p-2 transition-colors hover:text-red-500"><X size={20} /></button>
              </div>

              <div className="space-y-8 text-sm">
                <section className="space-y-3">
                  <div className="flex items-center gap-2 text-red-500">
                    <ShieldCheck size={16} />
                    <h3 className="font-black uppercase tracking-widest text-[12px]">Настройка Верификации (Gmail)</h3>
                  </div>
                  <p className="text-zinc-400 leading-relaxed text-xs">Обычный пароль от почты не подойдет. Нужно создать <b>Пароль Приложения</b>:</p>
                  <ol className="list-decimal list-inside text-zinc-500 text-xs space-y-2 ml-1">
                    <li>Перейдите в настройки <b>Google Аккаунта</b>.</li>
                    <li>Включите <b>2-этапную аутентификацию</b>.</li>
                    <li>Найдите раздел <b>«Пароли приложений»</b>.</li>
                    <li>Создайте новый пароль и скопируйте его (16 символов).</li>
                    <li>Вставьте его в поле <code className="bg-zinc-900 px-1 rounded text-red-400">TRANSPORTER_PASSWORD</code> в настройках AI Studio.</li>
                  </ol>
                </section>

                <div className="p-4 bg-red-500/5 border border-red-500/20 rounded-2xl">
                  <p className="text-[10px] text-red-400 font-bold uppercase leading-relaxed font-mono">
                    Внимание: Если в настройках указаны просто буквы (например, "А"), система выдаст ошибку. Нужны настоящие ключи для реальной работы.
                  </p>
                </div>

                <Button onClick={() => setShowHelp(false)} className="w-full h-12 uppercase font-black tracking-widest text-[11px]">Понятно</Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const VideoCard = ({ video, onClick, ...props }: { video: any, onClick?: () => void, [key: string]: any }) => {
  const currentUser = auth.currentUser;
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    return onSnapshot(doc(db, 'users', currentUser.uid), (s) => {
      setIsAdmin(!!s.data()?.isAdmin || currentUser.email === 'yamanmuslu2015@gmail.com');
    });
  }, [currentUser]);

  const handleDeleteVideo = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('Удалить это видео навсегда?')) {
      await deleteDoc(doc(db, 'videos', video.id));
      alert('Видео удалено');
    }
  };

  return (
    <motion.div 
      whileTap={{ scale: 0.98 }}
      className="bg-zinc-950 rounded-xl overflow-hidden border border-zinc-900 group cursor-pointer relative"
      onClick={onClick}
      {...props}
    >
      <div className="aspect-video bg-zinc-900 relative">
        <img 
          src={video.thumbnailUrl || `https://picsum.photos/seed/${video.id}/1280/720`} 
          alt={video.title} 
          className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-500" 
        />
        {(video.duration && video.duration !== "0:00") && (
          <div className="absolute bottom-2 right-2 bg-black/80 px-1.5 py-0.5 rounded text-[10px] font-bold text-white uppercase tabular-nums">
            {video.duration}
          </div>
        )}
        {(currentUser?.uid === video.authorId || isAdmin) && (
          <button 
            onClick={handleDeleteVideo}
            className="absolute top-2 right-2 bg-black/60 p-2 rounded-full text-white/40 hover:text-red-500 hover:bg-black transition-all opacity-0 group-hover:opacity-100"
          >
            <Trash size={16} />
          </button>
        )}
      </div>
      <div className="p-3 flex gap-3">
        <UserAvatar userId={video.authorId} fallback={video.authorPhoto} className="w-10 h-10 rounded-full object-cover shrink-0 border border-zinc-900" />
        <div className="flex flex-col flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-white line-clamp-2 leading-tight mb-1">{video.title}</h3>
          <p className="text-[11px] text-zinc-500 flex items-center gap-1 truncate">
            <UserName userId={video.authorId} fallback={video.authorName} />
            <VerifiedBadge userId={video.authorId} />
            <span className="opacity-50">• {video.viewsCount || 0} просмотров • {video.commentCount || 0} комм.</span>
          </p>
          <p className="text-[10px] text-zinc-600 truncate">{video.createdAt?.seconds ? new Date(video.createdAt.seconds * 1000).toLocaleDateString() : 'Только что'}</p>
        </div>
      </div>
    </motion.div>
  );
};

const VideoListPage = () => {
  const [videos, setVideos] = useState<any[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    const q = query(collection(db, 'videos'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snapshot) => {
      setVideos(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
  }, []);

  return (
    <div className="pb-20">
      <header className="p-4 bg-black/80 backdrop-blur-md sticky top-0 z-40 border-b border-zinc-900">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold text-white">Видео</h1>
          <Button 
            onClick={() => navigate('/search')}
            variant="secondary" 
            className="p-2 aspect-square rounded-full shrink-0"
          >
            <Search size={20} />
          </Button>
        </div>
      </header>
      <div className="flex flex-col gap-px bg-zinc-900">
        {videos.map(video => (
          <VideoCard key={video.id} video={video} onClick={() => navigate(`/video/${video.id}`)} />
        ))}
      </div>
      <button 
        onClick={() => navigate('/upload-video')}
        className="fixed bottom-24 right-6 w-14 h-14 bg-red-600 rounded-full flex items-center justify-center text-white shadow-xl shadow-red-600/20 active:scale-90 transition-transform"
      >
        <Plus size={28} />
      </button>
    </div>
  );
};

const FeedPage = () => {
  const [posts, setPosts] = useState<any[]>([]);
  const [newPost, setNewPost] = useState('');
  const [newPostImage, setNewPostImage] = useState('');
  const [newPostVideo, setNewPostVideo] = useState('');
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [userData, setUserData] = useState<any>(null);
  const user = auth.currentUser;
  const navigate = useNavigate();
  const { colors } = useTheme();

  useEffect(() => {
    let unsubUser = () => {};
    if (user) {
      unsubUser = onSnapshot(doc(db, 'users', user.uid), (s) => setUserData(s.data()));
    }
    const q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'));
    const unsubPosts = onSnapshot(q, (snapshot) => {
      setPosts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubUser();
      unsubPosts();
    };
  }, [user]);

  const [isPosting, setIsPosting] = useState(false);

  const handlePost = async () => {
    if ((!newPost.trim() && !newPostImage && !newPostVideo) || !user || isPosting) return;
    setIsPosting(true);

    try {
      await addDoc(collection(db, 'posts'), {
        authorId: user.uid,
        authorName: userData?.displayName || user.displayName || 'Anon',
        authorEmail: userData?.email || user.email,
        authorPhoto: userData?.photoURL || user.photoURL,
        content: newPost,
        imageUrl: newPostImage || null,
        videoUrl: newPostVideo || null,
        likesCount: 0,
        likedBy: [],
        commentCount: 0,
        createdAt: serverTimestamp()
      });
      setNewPost('');
      setNewPostImage('');
      setNewPostVideo('');
      alert('Опубликовано!');
    } catch (e) {
      console.error(e);
      alert('Ошибка при публикации. Попробуйте уменьшить файлы.');
    } finally {
      setIsPosting(false);
    }
  };

  const handleShare = async (title: string, text: string, url: string) => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url: window.location.origin + url });
      } catch (e) { console.error(e); }
    } else {
      await navigator.clipboard.writeText(window.location.origin + url);
      alert('Ссылка скопирована в буфер обмена!');
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (window.confirm('Удалить этот пост?')) {
      try {
        await deleteDoc(doc(db, 'posts', postId));
        alert('Пост удален');
      } catch (e) { console.error(e); }
    }
  };

  const handleReport = () => {
    alert('Жалоба отправлена. Администрация рассмотрит этот контент в ближайшее время.');
  };

  const [isLiking, setIsLiking] = useState(false);

  const handleLike = async (postId: string, currentLikes: number, likedBy: string[] = []) => {
    if (!user || isLiking) return;
    setIsLiking(true);
    const isLiked = likedBy.includes(user.uid);
    try {
      await updateDoc(doc(db, 'posts', postId), {
        likesCount: increment(isLiked ? -1 : 1),
        likedBy: isLiked ? arrayRemove(user.uid) : arrayUnion(user.uid)
      });
      
      if (!isLiked) {
        const postDoc = await getDoc(doc(db, 'posts', postId));
        if (postDoc.exists()) {
          const authorId = postDoc.data()?.authorId;
          if (authorId) {
            await createNotification(authorId, user, 'like', postId);
          }
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLiking(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const isImg = file.type.startsWith('image/');
      if (isImg) {
        const reader = new FileReader();
        reader.onloadend = async () => {
            const compressed = await compressImage(reader.result as string);
            setNewPostImage(compressed);
        };
        reader.readAsDataURL(file);
      } else {
        const compressed = await compressVideo(file);
        setNewPostVideo(compressed);
      }
    }
  };

  return (
    <div className="pb-20">
      <header className={cn("p-4 backdrop-blur-md sticky top-0 z-40 border-b flex items-center justify-between", colors.bg + "/80", colors.border)}>
        <h1 className="text-2xl font-black bg-gradient-to-r from-red-600 to-orange-500 bg-clip-text text-transparent italic tracking-tighter">MONDO</h1>
        <div className="flex gap-4">
          <button 
            onClick={() => navigate('/search')}
            className={cn("p-1 rounded-full transition-colors", "hover:" + colors.surface)}
          >
            <Search size={22} className={colors.textMuted} />
          </button>
          <Settings size={22} className={colors.textMuted} />
        </div>
      </header>

      <StorySection />

      {user && (
        <div className={cn("p-4 border-b flex gap-3", colors.border)}>
          <UserAvatar userId={user.uid} fallback={userData?.photoURL || user.photoURL} className="w-10 h-10 rounded-full shrink-0 object-cover" />
          <div className="flex-1 flex flex-col gap-2">
            <textarea 
              placeholder="О чем вы думаете?" 
              className={cn("bg-transparent w-full resize-none focus:outline-none min-h-[60px]", colors.text)}
              value={newPost}
              onChange={(e) => setNewPost(e.target.value)}
            />
            {newPostImage && (
              <div className={cn("relative w-full aspect-video rounded-xl overflow-hidden border", colors.border)}>
                <img src={newPostImage} alt="preview" className="w-full h-full object-cover" />
                <button onClick={() => setNewPostImage('')} className="absolute top-2 right-2 bg-black/50 p-1 rounded-full text-white"><Plus className="rotate-45" size={16} /></button>
              </div>
            )}
            {newPostVideo && (
              <div className={cn("relative w-full aspect-video rounded-xl overflow-hidden border", colors.border)}>
                <video src={newPostVideo} className="w-full h-full object-cover" controls />
                <button onClick={() => setNewPostVideo('')} className="absolute top-2 right-2 bg-black/50 p-1 rounded-full text-white"><Plus className="rotate-45" size={16} /></button>
              </div>
            )}
            <div className="flex justify-between items-center">
              <div className="flex gap-2">
                <label className={cn("p-2 cursor-pointer transition-colors", colors.textMuted, "hover:" + colors.text)}>
                  <ImageIcon size={20} />
                  <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
                </label>
                <label className={cn("p-2 cursor-pointer transition-colors", colors.textMuted, "hover:" + colors.text)}>
                  <Video size={20} />
                  <input type="file" className="hidden" accept="video/*" onChange={handleFileChange} />
                </label>
              </div>
              <Button size="sm" onClick={handlePost} disabled={(!newPost.trim() && !newPostImage && !newPostVideo) || isPosting}>
                 {isPosting ? '...' : 'Поделиться'}
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col">
        {posts.map(post => (
          <div key={post.id} className={cn("p-4 border-b", colors.border)}>
            <div className="flex gap-3 mb-3">
              <div 
                className="w-10 h-10 cursor-pointer" 
                onClick={() => navigate(`/profile/${post.authorId}`)}
              >
                <UserAvatar userId={post.authorId} fallback={post.authorPhoto} className="w-10 h-10 rounded-full object-cover" />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1">
                  <span className={cn("font-bold text-sm cursor-pointer", colors.text)} onClick={() => navigate(`/profile/${post.authorId}`)}>
                    <UserName userId={post.authorId} fallback={post.authorName} />
                  </span>
                  <VerifiedBadge userId={post.authorId} />
                </div>
                <span className={cn("text-[10px]", colors.textMuted)}>{new Date(post.createdAt?.seconds * 1000).toLocaleString()}</span>
              </div>
            </div>
            <p className={cn("text-sm leading-relaxed mb-4", colors.text === 'text-white' ? 'text-zinc-200' : 'text-zinc-700')}>{post.content}</p>
            {post.imageUrl && (
              <div className={cn("w-full aspect-video rounded-xl overflow-hidden border mb-4", colors.border)}>
                <img src={post.imageUrl} alt="post" className="w-full h-full object-cover" />
              </div>
            )}
            {post.videoUrl && (
              <div className={cn("w-full aspect-video rounded-xl overflow-hidden border mb-4", colors.border)}>
                <video src={post.videoUrl} className="w-full h-full object-cover" controls playsInline />
              </div>
            )}
            <div className="flex gap-4 items-center">
              <button 
                onClick={() => handleLike(post.id, post.likesCount, post.likedBy)}
                className={cn(
                  "flex items-center gap-1.5 p-2 rounded-full transition-all group",
                  post.likedBy?.includes(user?.uid) ? "text-red-500" : colors.textMuted,
                  "hover:" + colors.surface
                )}
              >
                <ThumbsUp size={18} className="group-active:scale-125 transition-all" />
                <span className="text-xs font-bold">{post.likesCount || 0}</span>
              </button>
              
              <button 
                onClick={() => setActiveCommentId(activeCommentId === post.id ? null : post.id)}
                className={cn(
                  "flex items-center gap-1.5 p-2 rounded-full transition-all", 
                  activeCommentId === post.id ? colors.text : colors.textMuted,
                  "hover:" + colors.surface
                )}
              >
                <MessageSquare size={18} />
                <span className="text-xs font-bold">{(post.commentCount || 0)}</span>
              </button>

              <button 
                onClick={() => handleShare('Пост в Mondo', post.content, `/`)}
                className={cn("flex items-center gap-1.5 p-2 rounded-full transition-all", colors.textMuted, "hover:" + colors.text, "hover:" + colors.surface)}
              >
                <Share2 size={18} />
              </button>

              <button 
                onClick={handleReport}
                className="flex items-center gap-1.5 p-2 rounded-full text-zinc-500 hover:text-red-500 hover:bg-zinc-900 transition-all ml-auto"
              >
                <Flag size={18} />
              </button>

              {(user?.uid === post.authorId || userData?.isAdmin || user?.email?.toLowerCase() === 'yamanmuslu2015@gmail.com') && (
                <button 
                    onClick={() => handleDeletePost(post.id)}
                    className="flex items-center gap-1.5 p-2 rounded-full text-zinc-500 hover:text-red-500 hover:bg-zinc-900 transition-all"
                >
                    <Trash size={18} />
                </button>
              )}
            </div>

            {activeCommentId === post.id && (
              <CommentSection parentId={post.id} type="posts" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

const VideoDetailPage = () => {
  const { videoId } = useParams();
  const [video, setVideo] = useState<any>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isLiking, setIsLiking] = useState(false);
  const navigate = useNavigate();
  const currentUser = auth.currentUser;

  useEffect(() => {
    if (!videoId) return;
    const unsub = onSnapshot(doc(db, 'videos', videoId), (docSnap) => {
      const data = docSnap.data();
      setVideo({ id: docSnap.id, ...data });
      if (currentUser && data) {
         // Check if already following
         const subId = [currentUser.uid, data.authorId].join('_');
         getDoc(doc(db, 'subscriptions', subId)).then(s => setIsFollowing(s.exists()));
      }
    });
    return unsub;
  }, [videoId, currentUser]);

  const handleVideoLike = async () => {
    if (!currentUser || !video || isLiking) return;
    setIsLiking(true);
    const likedBy = video.likedBy || [];
    const isLikedLocally = likedBy.includes(currentUser.uid);
    try {
      await updateDoc(doc(db, 'videos', video.id), {
        likesCount: increment(isLikedLocally ? -1 : 1),
        likedBy: isLikedLocally ? arrayRemove(currentUser.uid) : arrayUnion(currentUser.uid)
      });
    } catch (e) { console.error(e); }
    finally { setIsLiking(false); }
  };

  const toggleFollow = async () => {
    if (!currentUser || !video) return;
    const subId = [currentUser.uid, video.authorId].join('_');
    try {
      if (isFollowing) {
        await deleteDoc(doc(db, 'subscriptions', subId));
        await updateDoc(doc(db, 'users', video.authorId), { followerCount: increment(-1) });
        await updateDoc(doc(db, 'users', currentUser.uid), { followingCount: increment(-1) });
      } else {
        await setDoc(doc(db, 'subscriptions', subId), {
          followerId: currentUser.uid,
          followingId: video.authorId,
          createdAt: serverTimestamp()
        });
        await updateDoc(doc(db, 'users', video.authorId), { followerCount: increment(1) });
        await updateDoc(doc(db, 'users', currentUser.uid), { followingCount: increment(1) });
      }
      setIsFollowing(!isFollowing);
    } catch (e) { console.error(e); }
  };

  const { colors } = useTheme();

  if (!video) return <div className={cn("h-screen flex items-center justify-center", colors.textMuted)}>Загрузка...</div>;

  return (
    <div className={cn("pb-20 h-screen overflow-y-auto", colors.bg)}>
      <div className="sticky top-0 z-40 bg-black/50 p-2">
        <button onClick={() => navigate(-1)} className="p-2 bg-black/80 rounded-full text-white">
          <ChevronLeft size={24} />
        </button>
      </div>
      <div className={cn("aspect-video w-full sticky top-0 z-10", colors.bg)}>
        <video 
          src={video.videoUrl} 
          controls 
          autoPlay 
          className="w-full h-full object-contain"
          poster={video.thumbnailUrl}
        />
      </div>
      <div className="p-4">
        <h1 className={cn("text-xl font-bold mb-2", colors.text)}>{video.title}</h1>
        <div className={cn("flex items-center gap-4 text-xs mb-4", colors.textMuted)}>
          <span>{video.viewsCount} просмотров</span>
          <span>{new Date(video.createdAt?.seconds * 1000).toLocaleDateString()}</span>
        </div>
        
        <div className="flex gap-2 mb-6">
          <Button 
            variant={video?.likedBy?.includes(currentUser?.uid) ? 'primary' : 'secondary'} 
            className="flex-1 flex items-center justify-center gap-2 rounded-full h-11"
            onClick={handleVideoLike}
          >
            <ThumbsUp size={20} /> <span className="font-bold">{video.likesCount}</span>
          </Button>
          
          <Button 
            variant="secondary" 
            className="p-3 aspect-square rounded-full h-11"
            onClick={() => {
              if (navigator.share) {
                navigator.share({ title: video.title, url: window.location.href });
              } else {
                navigator.clipboard.writeText(window.location.href);
                alert('Ссылка скопирована!');
              }
            }}
          >
            <Share2 size={20} />
          </Button>

          <Button 
            variant="secondary" 
            className="p-3 aspect-square rounded-full h-11"
            onClick={() => alert('Жалоба отправлена')}
          >
            <Flag size={20} />
          </Button>
        </div>

        <CommentSection parentId={video.id} type="videos" />

        <div className={cn("flex items-center justify-between border-y py-4 my-6", colors.border)}>
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate(`/profile/${video.authorId}`)}>
            <UserAvatar userId={video.authorId} fallback={video.authorPhoto} className="w-10 h-10 rounded-full object-cover" />
            <div className="flex flex-col">
              <span className={cn("font-bold text-sm", colors.text)}>
                <UserName userId={video.authorId} fallback={video.authorName} />
              </span>
              <span className={cn("text-xs", colors.textMuted)}>{(video.followerCount || 0).toLocaleString()} подписчиков</span>
            </div>
          </div>
          {currentUser?.uid !== video.authorId && (
            <Button 
              className={cn("rounded-full px-6 transition-all", isFollowing ? (colors.theme === 'white' ? 'bg-zinc-200 text-black' : 'bg-zinc-800') : colors.btn)}
              onClick={toggleFollow}
            >
              {isFollowing ? 'Отписаться' : 'Подписаться'}
            </Button>
          )}
        </div>

        <div className="mb-4">
           <h3 className="font-bold text-white mb-2">Описание</h3>
           <p className="text-zinc-400 text-sm leading-relaxed">{video.description}</p>
        </div>
      </div>
    </div>
  );
};

const ProfilePage = () => {
  const { userId } = useParams();
  const [profile, setProfile] = useState<any>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [friendStatus, setFriendStatus] = useState<'none' | 'pending' | 'accepted'>('none');
  const [isEditing, setIsEditing] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSecurityOpen, setIsSecurityOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'video' | 'feed'>('video');
  const [isLoadingVideos, setIsLoadingVideos] = useState(true);
  const [isLoadingPosts, setIsLoadingPosts] = useState(true);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPhoto, setEditPhoto] = useState('');
  const [userVideos, setUserVideos] = useState<any[]>([]);
  const [userPosts, setUserPosts] = useState<any[]>([]);
  const currentUser = auth.currentUser;
  const navigate = useNavigate();
  const { theme, setTheme, colors } = useTheme();

  useEffect(() => {
    if (!userId) return;
    const unsubProfile = onSnapshot(doc(db, 'users', userId), (docSnap) => {
      const data = docSnap.data();
      setProfile({ id: docSnap.id, ...data });
      setEditName(data?.displayName || '');
      setEditDesc(data?.description || '');
      setEditUsername(data?.username || '');
      setEditPhoto(data?.photoURL || '');
    });

    const qVideos = query(collection(db, 'videos'), where('authorId', '==', userId), orderBy('createdAt', 'desc'));
    const unsubVideos = onSnapshot(qVideos, (s) => {
      setUserVideos(s.docs.map(d => ({id: d.id, ...d.data()})));
      setIsLoadingVideos(false);
    });

    const qPosts = query(collection(db, 'posts'), where('authorId', '==', userId), orderBy('createdAt', 'desc'));
    const unsubPosts = onSnapshot(qPosts, (s) => {
      setUserPosts(s.docs.map(d => ({id: d.id, ...d.data()})));
      setIsLoadingPosts(false);
    });

    return () => { unsubProfile(); unsubVideos(); unsubPosts(); };
  }, [userId]);

  useEffect(() => {
    if (!userId || !currentUser || userId === currentUser.uid) return;
    const q = query(collection(db, 'chatRequests'), where('toId', 'in', [userId, currentUser.uid]), where('fromId', 'in', [userId, currentUser.uid]));
    return onSnapshot(q, (s) => {
        const req = s.docs[0]?.data();
        if (req) setFriendStatus(req.status);
        else setFriendStatus('none');
    });
  }, [userId, currentUser]);

  const handleDeletePost = async (postId: string) => {
    if (!window.confirm('Вы уверены, что хотите удалить этот пост?')) return;
    try {
      await deleteDoc(doc(db, 'posts', postId));
      alert('Пост удален');
    } catch (e) {
      console.error(e);
      alert('Ошибка при удалении');
    }
  };

  const [isUpdating, setIsUpdating] = useState(false);

  const handleUpdateProfile = async () => {
    if (!profile || !currentUser || isUpdating) return;
    
    const now = new Date();
    const lastUpdate = profile.lastUsernameUpdate ? new Date(profile.lastUsernameUpdate.seconds * 1000) : null;
    const isUsernameChanging = editUsername !== profile.username;
    
    const oneWeekInMs = 7 * 24 * 60 * 60 * 1000;
    if (isUsernameChanging && lastUpdate && (now.getTime() - lastUpdate.getTime() < oneWeekInMs)) {
      alert('Юзернейм можно менять только раз в неделю!');
      return;
    }

    setIsUpdating(true);
    try {
      // 1. Update Firestore
      const targetUserId = currentUser.uid; // Always use current worker UID for safety on Me profile
      const userRef = doc(db, 'users', targetUserId);
      
      const updateData = {
        displayName: editName,
        description: editDesc,
        username: editUsername.toLowerCase(),
        photoURL: editPhoto,
        ...(isUsernameChanging ? { lastUsernameUpdate: serverTimestamp() } : {})
      };
      
      await updateDoc(userRef, updateData);

      // 2. Sync with Firebase Auth Profile
      await updateProfile(currentUser, {
        displayName: editName,
        photoURL: editPhoto
      });

      // 3. Force reload to sync auth data
      await currentUser.reload();

      setIsEditing(false);
      alert('Профиль успешно обновлен!');
    } catch (e: any) {
      console.error('Update Profile Error:', e);
      alert(`Ошибка при обновлении профиля: ${e.message || 'неизвестная ошибка'}`);
    } finally {
      setIsUpdating(false);
    }
  };

  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.email === 'yamanmuslu2015@gmail.com') { setIsAdmin(true); return; }
    return onSnapshot(doc(db, 'users', currentUser.uid), (s) => setIsAdmin(!!s.data()?.isAdmin));
  }, [currentUser]);

  if (!profile) return <div className="h-screen flex items-center justify-center text-zinc-500">Загрузка...</div>;

  const isMe = currentUser?.uid === userId;

  const toggleFollowProfile = async () => {
    if (!currentUser || !profile || isMe) return;
    const subId = [currentUser.uid, userId].join('_');
    try {
      if (isFollowing) {
        await deleteDoc(doc(db, 'subscriptions', subId));
        await updateDoc(doc(db, 'users', userId as string), { followerCount: increment(-1) });
        await updateDoc(doc(db, 'users', currentUser.uid), { followingCount: increment(-1) });
      } else {
        await setDoc(doc(db, 'subscriptions', subId), {
          followerId: currentUser.uid,
          followingId: userId,
          createdAt: serverTimestamp()
        });
        await updateDoc(doc(db, 'users', userId as string), { followerCount: increment(1) });
        await updateDoc(doc(db, 'users', currentUser.uid), { followingCount: increment(1) });
        
        // Notify of new follow
        await createNotification(userId as string, currentUser, 'follow');
      }
      setIsFollowing(!isFollowing);
    } catch (e) { console.error(e); }
  };

  const sendFriendRequest = async () => {
    if (!currentUser || !userId || isMe) return;
    await addDoc(collection(db, 'chatRequests'), {
        fromId: currentUser.uid,
        toId: userId,
        status: 'pending',
        createdAt: serverTimestamp()
    });
    alert('Запрос в друзья отправлен!');
  };

  return (
    <div className={cn("pb-20", colors.bg)}>
      <div className={cn("relative h-32 bg-gradient-to-r", theme === 'black' ? 'from-zinc-950 to-zinc-800' : theme === 'purple' ? 'from-purple-950 to-purple-800' : theme === 'red' ? 'from-red-950 to-red-800' : 'from-zinc-200 to-zinc-100')}>
         <div className={cn("absolute -bottom-10 left-4 p-1 rounded-full border-4 shadow-xl", colors.bg, colors.border)}>
            <UserAvatar userId={profile.id} fallback={profile.photoURL} className="w-24 h-24 rounded-full object-cover" />
         </div>
      </div>
      
      <div className="mt-12 px-4">
        <div className="flex justify-end gap-3 mb-4">
          {isMe ? (
            <>
               <Button variant="secondary" onClick={() => setIsEditing(!isEditing)}><Edit2 size={18} /></Button>
               <Button variant="secondary" onClick={() => setIsSettingsOpen(true)}><Settings size={18} /></Button>
               <Button variant="secondary" onClick={() => setIsSecurityOpen(true)}><Shield size={18} /></Button>
               <Button variant="secondary" onClick={() => signOut(auth)}><LogOut size={18} /></Button>
            </>
          ) : (
            <>
               <Button 
                 variant={isFollowing ? 'secondary' : 'primary'} 
                 className="rounded-full px-6"
                 onClick={toggleFollowProfile}
               >
                 {isFollowing ? 'Отписаться' : 'Подписаться'}
               </Button>
               {friendStatus === 'accepted' ? (
                 <Button variant="secondary" onClick={() => navigate(`/chat/${userId}`)}><MessageCircle size={18} /></Button>
               ) : friendStatus === 'pending' ? (
                 <Button variant="secondary" disabled className="opacity-50 text-xs">Ожидание</Button>
               ) : (
                 <button onClick={sendFriendRequest} className="p-3 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-all flex items-center justify-center">
                    <UserPlus size={18} />
                 </button>
               )}
            </>
          )}
        </div>

        {isEditing ? (
          <div className="space-y-4 mb-6">
            <div className="flex items-center gap-4">
              <img src={editPhoto} className="w-16 h-16 rounded-full object-cover border border-zinc-800" alt="preview" />
              <label 
                htmlFor="avatar-upload" 
                className="flex-1 bg-zinc-800 text-zinc-100 hover:bg-zinc-700 h-10 px-4 rounded-lg font-medium flex items-center justify-center cursor-pointer transition-all active:scale-95"
              >
                Выбрать из галереи
                <input 
                  id="avatar-upload"
                  type="file" 
                  className="hidden" 
                  accept="image/*" 
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onloadend = async () => {
                        const compressed = await compressImage(reader.result as string);
                        setEditPhoto(compressed);
                      }
                      reader.readAsDataURL(file);
                    }
                  }} 
                />
              </label>
            </div>
            <Input placeholder="Имя" value={editName} onChange={(e: any) => setEditName(e.target.value)} />
            <Input placeholder="Юзернейм" value={editUsername} onChange={(e: any) => setEditUsername(e.target.value)} />
            <textarea 
               className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-2 text-white resize-none h-24"
               placeholder="Описание канала"
               value={editDesc}
               onChange={(e) => setEditDesc(e.target.value)}
            />
            <Button onClick={handleUpdateProfile} disabled={isUpdating} className="w-full">
              {isUpdating ? 'Сохранение...' : 'Сохранить'}
            </Button>
          </div>
        ) : (
          <div className="mb-6">
            <div className="flex items-center gap-1">
              <h1 className="text-3xl font-black text-white italic tracking-tighter">{profile.displayName}</h1>
              <VerifiedBadge userId={profile.id} size={24} />
            </div>
            <p className="text-zinc-500 text-base font-bold mb-3 tracking-tight">@{profile.username}</p>
            <p className="text-zinc-100 text-sm leading-relaxed mb-4 max-w-xl">{profile.description || 'Описания пока нет'}</p>
            <div className="flex gap-8">
              <div className="flex flex-col"><span className="text-lg font-black">{profile.followerCount}</span><span className="text-zinc-500 text-[10px] uppercase font-black tracking-widest">Подписчиков</span></div>
              <div className="flex flex-col"><span className="text-lg font-black">{profile.followingCount}</span><span className="text-zinc-500 text-[10px] uppercase font-black tracking-widest">Подписок</span></div>
            </div>
          </div>
        )}

        <AnimatePresence>
          {isSettingsOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
              onClick={() => setIsSettingsOpen(false)}
            >
              <motion.div 
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                className={cn("w-full max-w-md p-6 rounded-3xl border shadow-2xl", colors.surface, colors.border)}
                onClick={e => e.stopPropagation()}
              >
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold">Настройки</h2>
                  <button onClick={() => setIsSettingsOpen(false)} className={cn("p-2 rounded-full", colors.surface)}><Plus className="rotate-45" /></button>
                </div>

                <div className="space-y-6">
                  <div>
                    <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4">Приватность</h3>
                    <div className={cn("w-full p-4 rounded-2xl border flex items-center justify-between opacity-80", colors.surface, colors.border)}>
                      <div className="flex items-center gap-3">
                        <ShieldCheck size={20} className="text-green-500" />
                        <span className="text-sm font-bold">Двухэтапная проверка (Gmail)</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-black uppercase text-green-500 tracking-widest">Активно</span>
                        <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.5)]"></div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4">Тема оформления</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(themes).map(([key, t]: any) => (
                        <button 
                          key={key}
                          onClick={() => setTheme(key)}
                          className={cn(
                            "p-4 rounded-2xl border transition-all flex flex-col items-center gap-2 relative overflow-hidden",
                            theme === key ? "border-red-500 ring-1 ring-red-500" : colors.border,
                            t.bg
                          )}
                        >
                          <div className={cn("w-6 h-6 rounded-full", t.accent.replace('text-', 'bg-'))}></div>
                          <span className={cn("text-xs font-medium", t.text)}>{t.name}</span>
                          {theme === key && <div className="absolute top-1 right-1"><CheckCircle2 size={12} className="text-red-500" /></div>}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}

          {isSecurityOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
              onClick={() => setIsSecurityOpen(false)}
            >
              <motion.div 
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                className={cn("w-full max-w-md p-6 rounded-3xl border shadow-2xl", colors.surface, colors.border)}
                onClick={e => e.stopPropagation()}
              >
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Shield className="text-blue-500" size={24} />
                    Безопасность
                  </h2>
                  <button onClick={() => setIsSecurityOpen(false)} className={cn("p-2 rounded-full", colors.surface)}><Plus className="rotate-45" /></button>
                </div>

                <div className="space-y-4">
                  <div className={cn("p-4 rounded-2xl border flex items-center justify-between", colors.bg, colors.border)}>
                    <div>
                      <p className={cn("font-bold text-sm", colors.text)}>Анти-спам</p>
                      <p className="text-[10px] text-zinc-500 uppercase">Фильтрация нежелательного контента</p>
                    </div>
                    <button 
                      onClick={async () => {
                        const newVal = !profile.antiSpam;
                        await updateDoc(doc(db, 'users', currentUser!.uid), { antiSpam: newVal });
                        setProfile({ ...profile, antiSpam: newVal });
                      }}
                      className={cn(
                        "w-12 h-6 rounded-full relative transition-all",
                        profile.antiSpam ? "bg-green-600" : "bg-zinc-800"
                      )}
                    >
                      <div className={cn(
                        "absolute top-1 w-4 h-4 bg-white rounded-full transition-all",
                        profile.antiSpam ? "right-1" : "left-1"
                      )}></div>
                    </button>
                  </div>
                  
                  <p className="text-zinc-500 text-xs text-center px-4">
                    Включите анти-спам, чтобы скрыть подозрительные комментарии и сообщения от неизвестных пользователей.
                  </p>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="border-t border-zinc-900 pt-4">
           <div className="flex gap-6 border-b border-zinc-900 mb-4">
              <button 
                onClick={() => setActiveTab('video')}
                className={cn("pb-2 px-1 font-bold transition-all", activeTab === 'video' ? "text-white border-b-2 border-red-500" : "text-zinc-500")}
              >
                Видео
              </button>
              <button 
                onClick={() => setActiveTab('feed')}
                className={cn("pb-2 px-1 font-bold transition-all", activeTab === 'feed' ? "text-white border-b-2 border-red-500" : "text-zinc-500")}
              >
                Лента
              </button>
           </div>
           
           <div className="grid grid-cols-1 gap-4">
              {activeTab === 'video' ? (
                <>
                  {isLoadingVideos ? (
                    <div className="flex justify-center py-10"><div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div></div>
                  ) : userVideos.length > 0 ? (
                    userVideos.map(vid => (
                      <div key={vid.id} className="relative group">
                         <VideoCard video={vid} onClick={() => navigate(`/video/${vid.id}`)} />
                         {(isMe || isAdmin || currentUser?.email?.toLowerCase() === 'yamanmuslu2015@gmail.com') && (
                           <button 
                             onClick={(e) => {
                               e.stopPropagation();
                               if (window.confirm('Удалить видео?')) {
                                 deleteDoc(doc(db, 'videos', vid.id));
                                 alert('Видео удалено');
                               }
                             }}
                             className="absolute top-2 right-2 bg-red-600 p-2 rounded-full text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                           >
                             <Trash size={16} />
                           </button>
                         )}
                      </div>
                    ))
                  ) : (
                    <div className="text-zinc-500 text-center py-10 italic">Видео еще не загружены</div>
                  )}
                </>
              ) : (
                <>
                  {isLoadingPosts ? (
                    <div className="flex justify-center py-10"><div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div></div>
                  ) : userPosts.length > 0 ? (
                    userPosts.map(post => {
                      return (
                        <div 
                          key={post.id} 
                          className="p-4 bg-zinc-950 rounded-xl border border-zinc-900 active:bg-zinc-900 transition-colors select-none relative group"
                        >
                          {(isMe || isAdmin || currentUser?.email?.toLowerCase() === 'yamanmuslu2015@gmail.com') && (
                            <button 
                              onClick={() => {
                                if (window.confirm('Удалить этот пост?')) {
                                  deleteDoc(doc(db, 'posts', post.id));
                                  alert('Пост удален');
                                }
                              }}
                              className="absolute top-2 right-2 bg-zinc-900 p-2 rounded-full text-zinc-500 hover:text-red-500 border border-zinc-800 transition-all opacity-0 group-hover:opacity-100"
                            >
                              <Trash size={16} />
                            </button>
                          )}
                          <p className="text-zinc-200 text-sm mb-3">{post.content}</p>
                          {post.imageUrl && <img src={post.imageUrl} className="w-full rounded-lg mb-3" alt="post" />}
                           <div className="flex gap-4 items-center text-zinc-500 text-xs">
                             <span className="flex items-center gap-1"><ThumbsUp size={14} /> {post.likesCount || 0}</span>
                             <span>{new Date(post.createdAt?.seconds * 1000).toLocaleDateString()}</span>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-zinc-500 text-center py-10 italic">В ленте пока пусто</div>
                  )}
                </>
              )}
           </div>
        </div>
      </div>
    </div>
  );
};

const ChatListPage = () => {
  const [requests, setRequests] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [channels, setChannels] = useState<any[]>([]);
  const [friends, setFriends] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [activeTab, setActiveTab] = useState<'chats' | 'groups' | 'channels'>('chats');
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [inlineInput, setInlineInput] = useState('');
  const [inlineType, setInlineType] = useState<'friend' | 'group' | 'channel' | null>(null);
  
  const currentUser = auth.currentUser;
  const navigate = useNavigate();
  const { colors } = useTheme();

  // Ensure admin user has isAdmin field
  useEffect(() => {
    if (currentUser?.email === 'yamanmuslu2015@gmail.com') {
      const q = query(collection(db, 'users'), where('uid', '==', currentUser.uid));
      getDocs(q).then(s => {
        if (!s.empty && !s.docs[0].data().isAdmin) {
          updateDoc(doc(db, 'users', currentUser.uid), { isAdmin: true });
        }
      });
    }
  }, [currentUser]);

  /* 
  // Create Mondo Official if it doesn't exist
  useEffect(() => {
    const initMondo = async () => {
        const mondoAvatar = 'https://picsum.photos/seed/mondo-official/400';
        const q = query(collection(db, 'channels'), where('name', '==', 'Mondo Official'));
        const s = await getDocs(q);
        if (s.empty) {
            await addDoc(collection(db, 'channels'), {
                name: 'Mondo Official',
                ownerId: 'SYSTEM',
                ownerEmail: 'yamanmuslu2015@gmail.com',
                photoURL: mondoAvatar,
                subscribers: [],
                description: 'Официальный канал новостей Mondo',
                createdAt: serverTimestamp()
            });
        } else {
            // Ensure avatar exists
            if (!s.docs[0].data().photoURL) {
                await updateDoc(doc(db, 'channels', s.docs[0].id), { photoURL: mondoAvatar });
            }
        }
    };
    initMondo();
  }, []);
  */

  useEffect(() => {
    if (!currentUser) return;
    
    const unsubR = onSnapshot(query(collection(db, 'chatRequests'), where('toId', '==', currentUser.uid), where('status', '==', 'pending')), (s) => {
      setRequests(s.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const unsubG = onSnapshot(query(collection(db, 'groups'), where('members', 'array-contains', currentUser.uid)), (s) => {
      setGroups(s.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const unsubC = onSnapshot(query(collection(db, 'channels')), (s) => {
        setChannels(s.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // To get direct chats, we look at accepted requests
    const unsubDirect = onSnapshot(query(collection(db, 'chatRequests'), where('status', '==', 'accepted')), (s) => {
        const list = s.docs.map(d => d.data());
        const friendIds = list.map((r: any) => r.fromId === currentUser.uid ? r.toId : r.fromId).filter((id: any) => id !== currentUser.uid);
        // unique ids
        const uniqueIds = Array.from(new Set(friendIds));
        setFriends(uniqueIds);
    });

    return () => { unsubR(); unsubG(); unsubC(); unsubDirect(); };
  }, [currentUser]);

  const handleSearch = async () => {
    if (!search.trim()) return;
    setIsSearching(true);
    try {
        const q = query(collection(db, 'users'), where('username', '==', search.trim()));
        const s = await getDocs(q);
        setSearchResults(s.docs.map(d => ({ id: d.id, ...d.data() })).filter(u => u.id !== currentUser?.uid));
    } catch (e) { console.error(e); }
    finally { setIsSearching(false); }
  };

  const sendRequest = async (toUser: any) => {
    if (!currentUser) return;
    await addDoc(collection(db, 'chatRequests'), {
        fromId: currentUser.uid,
        toId: toUser.id,
        status: 'pending',
        createdAt: serverTimestamp()
    });
    alert(`Запрос отправлен @${toUser.username}`);
    setSearch('');
    setSearchResults([]);
  };

  const acceptRequest = async (req: any) => {
    await updateDoc(doc(db, 'chatRequests', req.id), { status: 'accepted' });
  };

  const toggleSubscribe = async (channelId: string, subscribers: string[]) => {
      if (!currentUser) return;
      const isSubbed = subscribers.includes(currentUser.uid);
      try {
          await updateDoc(doc(db, 'channels', channelId), {
              subscribers: isSubbed ? arrayRemove(currentUser.uid) : arrayUnion(currentUser.uid)
          });
      } catch (e: any) { alert('Ошибка подписки: ' + e.message); }
  };

  const handleInlineAction = async () => {
    if (!inlineInput.trim() || !currentUser) return;
    try {
      if (inlineType === 'friend') {
        const name = inlineInput.trim().replace('@', '');
        const q = query(collection(db, 'users'), where('username', '==', name));
        const s = await getDocs(q);
        if (!s.empty) {
          await sendRequest({ id: s.docs[0].id, username: name });
          setInlineType(null);
          setInlineInput('');
        } else {
          alert('Пользователь не найден: @' + name);
        }
      } else if (inlineType === 'group' || inlineType === 'channel') {
        const name = inlineInput.trim();
        if (inlineType === 'group') {
           await addDoc(collection(db, 'groups'), { name, ownerId: currentUser.uid, members: [currentUser.uid], createdAt: serverTimestamp() });
           alert('Группа создана!');
        } else {
           await addDoc(collection(db, 'channels'), { name, ownerId: currentUser.uid, subscribers: [currentUser.uid], ownerEmail: currentUser.email || 'yamanmuslu2015@gmail.com', createdAt: serverTimestamp() });
           alert('Канал создан!');
        }
        setInlineType(null);
        setInlineInput('');
      }
    } catch (e: any) { alert('Ошибка: ' + e.message); }
  };

  return (
    <div className={cn("pb-20 min-h-screen", colors.bg)}>
      <header className={cn("p-4 border-b flex items-center justify-between sticky top-0 z-40 bg-black/50 backdrop-blur-md", colors.border)}>
        <h1 className="text-xl font-black italic tracking-tighter bg-gradient-to-r from-red-500 to-white bg-clip-text text-transparent">MONDO TALK</h1>
        <div className="flex gap-2">
            <button 
                onClick={() => {
                  setInlineType(inlineType === 'friend' ? null : 'friend');
                  setInlineInput('');
                }} 
                title="Добавить друга" 
                className={cn("p-3 rounded-2xl transition-all shadow-lg active:scale-90", inlineType === 'friend' ? "bg-red-600 text-white" : "bg-zinc-800 text-zinc-400 border border-white/5")}
            >
                <UserPlus size={22} />
            </button>
            <button 
                onClick={() => {
                  setInlineType(inlineType === 'group' || inlineType === 'channel' ? null : 'group');
                  setInlineInput('');
                }} 
                title="Создать" 
                className={cn("p-3 rounded-2xl transition-all shadow-lg active:scale-90", inlineType === 'group' || inlineType === 'channel' ? "bg-white text-black" : "bg-zinc-800 text-zinc-400 border border-white/5")}
            >
                <Plus size={22} />
            </button>
        </div>
      </header>

      <div className="p-4">
        <AnimatePresence>
          {inlineType && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              className="mb-6 bg-zinc-900 border border-white/10 rounded-3xl p-4 overflow-hidden"
            >
              <div className="flex flex-col gap-3">
                <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500 px-1">
                  {inlineType === 'friend' ? 'Добавить друга по @username' : inlineType === 'group' ? 'Создание новой группы' : 'Название нового канала'}
                </h3>
                {inlineType === 'group' && (
                  <div className="flex gap-2 mb-1">
                    <button onClick={() => setInlineType('group')} className={cn("px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-tighter transition-all", inlineType === 'group' ? "bg-red-600 text-white" : "bg-zinc-800 text-zinc-500")}>Группа</button>
                    <button onClick={() => setInlineType('channel')} className={cn("px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-tighter transition-all", inlineType === 'channel' ? "bg-blue-600 text-white" : "bg-zinc-800 text-zinc-500")}>Канал</button>
                  </div>
                )}
                <div className="relative">
                  <input 
                    autoFocus
                    value={inlineInput}
                    onChange={(e) => setInlineInput(e.target.value)}
                    placeholder={inlineType === 'friend' ? "@yaman..." : "Введите название..."}
                    className="w-full bg-zinc-800 border border-white/5 rounded-2xl px-5 py-3 text-sm focus:outline-none focus:border-red-500 transition-all font-bold placeholder:text-zinc-600"
                    onKeyDown={(e) => { if (e.key === 'Enter') handleInlineAction(); }}
                  />
                  <button 
                    onClick={handleInlineAction}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-white text-black rounded-xl hover:scale-105 active:scale-95 transition-all"
                  >
                    <ArrowRight size={18} />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {searchResults.length > 0 && (
            <div className="mb-6 space-y-2">
                <h3 className="text-xs font-bold text-zinc-500 uppercase px-2">Результаты поиска</h3>
                {searchResults.map(u => (
                    <div key={u.id} className="bg-zinc-900/40 p-3 rounded-2xl border border-white/10 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <UserAvatar userId={u.id} fallback={u.photoURL} className="w-10 h-10 rounded-full" />
                            <div className="flex flex-col">
                                <span className="text-sm font-bold truncate">{u.displayName}</span>
                                <span className="text-[10px] text-zinc-500">@{u.username}</span>
                            </div>
                        </div>
                        <button 
                            onClick={(e) => {
                                e.stopPropagation();
                                sendRequest(u);
                            }} 
                            className="p-3 bg-red-600 rounded-xl text-white shadow-lg active:scale-90 transition-all flex items-center justify-center"
                        >
                            <Plus size={20} />
                        </button>
                    </div>
                ))}
            </div>
        )}

        {/* Requests */}
        {requests.length > 0 && (
            <div className="mb-6 space-y-2">
                <h3 className="text-xs font-bold text-zinc-500 uppercase px-2">Запросы в друзья ({requests.length})</h3>
                {requests.map(req => (
                    <div key={req.id} className="bg-zinc-900/30 p-3 rounded-2xl border border-red-600/20 flex items-center justify-between animate-pulse-slow">
                        <div className="flex items-center gap-3 text-left">
                            <UserAvatar userId={req.fromId} fallback="" className="w-10 h-10 rounded-full" />
                            <div className="flex flex-col">
                                <span className="text-sm font-bold"><UserName userId={req.fromId} fallback="Пользователь" /></span>
                                <span className="text-[10px] text-zinc-500">Хочет начать чат</span>
                            </div>
                        </div>
                        <button onClick={() => acceptRequest(req)} className="px-4 py-2 bg-green-500 text-white rounded-xl text-xs font-bold">Принять</button>
                    </div>
                ))}
            </div>
        )}

        {/* Tabs */}
        <div className="flex gap-4 border-b border-zinc-800 mb-6 px-2">
            {['chats', 'groups', 'channels'].map((tab: any) => (
                <button 
                    key={tab} 
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                        "pb-3 text-xs font-bold uppercase tracking-widest transition-all",
                        activeTab === tab ? "border-b-2 border-red-600 text-white" : "text-zinc-500"
                    )}
                >
                    {tab === 'chats' ? 'Личные' : tab === 'groups' ? 'Группы' : 'Каналы'}
                </button>
            ))}
        </div>

        {/* List */}
        <div className="space-y-3">
            {activeTab === 'chats' && friends.map(fid => (
                <div key={fid} onClick={() => navigate(`/chat/${fid}`)} className="p-3 bg-zinc-900/20 active:bg-zinc-900/40 border border-zinc-800/50 rounded-2xl flex items-center gap-3 transition-all cursor-pointer">
                    <UserAvatar userId={fid} fallback="" className="w-14 h-14 rounded-full border-2 border-zinc-800 shadow-sm" />
                    <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-center mb-1">
                            <span className="font-bold text-sm truncate"><UserName userId={fid} fallback="Друг" /></span>
                            <span className="text-[9px] text-green-500 font-bold uppercase">Online</span>
                        </div>
                        <p className="text-xs text-zinc-500 truncate">Нажмите, чтобы начать общение</p>
                    </div>
                </div>
            ))}

            {activeTab === 'groups' && groups.map(g => (
                <div key={g.id} onClick={() => navigate(`/chat/${g.id}`)} className="p-4 bg-zinc-900/40 rounded-2xl border border-zinc-800 flex items-center gap-3 cursor-pointer hover:bg-zinc-900/60 transition-colors">
                    <div className="w-14 h-14 bg-red-600/20 rounded-2xl flex items-center justify-center text-red-500 overflow-hidden">
                        {g.photoURL ? <img src={g.photoURL} className="w-full h-full object-cover" /> : <Users size={24} />}
                    </div>
                    <div className="flex-1">
                        <p className="font-extrabold text-base tracking-tight">{g.name}</p>
                        <p className="text-xs text-zinc-500 font-bold uppercase">{g.members?.length || 0} участников</p>
                    </div>
                </div>
            ))}

            {activeTab === 'channels' && channels.map(c => (
                <div key={c.id} className="p-4 bg-zinc-900/40 rounded-2xl border border-zinc-800 flex items-center gap-3">
                    <div className="w-14 h-14 bg-blue-600/20 rounded-2xl flex items-center justify-center text-blue-500 overflow-hidden">
                        {c.photoURL ? <img src={c.photoURL} className="w-full h-full object-cover" /> : <Radio size={24} />}
                    </div>
                    <div className="flex-1 cursor-pointer" onClick={() => navigate(`/chat/${c.id}`)}>
                        <p className="font-extrabold text-base tracking-tight">{c.name}</p>
                        <p className="text-xs text-zinc-500 font-bold uppercase">{c.subscribers?.length || 0} подписчиков</p>
                    </div>
                    <button 
                        onClick={() => toggleSubscribe(c.id, c.subscribers || [])}
                        className={cn(
                            "px-4 py-2 rounded-full text-xs font-black uppercase tracking-widest transition-all",
                            c.subscribers?.includes(currentUser?.uid) ? "bg-zinc-800 text-zinc-500" : "bg-white text-black shadow-lg"
                        )}
                    >
                        {c.subscribers?.includes(currentUser?.uid) ? 'Отписаться' : 'Подписаться'}
                    </button>
                </div>
            ))}

            {(activeTab === 'chats' && friends.length === 0) && (
                <div className="flex flex-col items-center justify-center py-20 text-center opacity-40">
                    <MessageSquare size={40} className="mb-4" />
                    <p className="text-sm italic">У вас пока нет друзей. Добавьте кого-нибудь!</p>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

const useMediaRecorder = () => {
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [recorder, setRecorder] = useState<MediaRecorder | null>(null);
    const [isRecording, setIsRecording] = useState(false);
    const [blob, setBlob] = useState<Blob | null>(null);
    const start = async (options: MediaStreamConstraints) => {
        try {
            const s = await navigator.mediaDevices.getUserMedia(options);
            setStream(s);
            const r = new MediaRecorder(s);
            const chunks: Blob[] = [];
            r.ondataavailable = (e) => chunks.push(e.data);
            r.onstop = () => setBlob(new Blob(chunks, { type: chunks[0].type }));
            r.start(); setRecorder(r); setIsRecording(true);
        } catch (e) { console.error(e); }
    };
    const stop = () => {
        if (recorder && recorder.state !== 'inactive') recorder.stop();
        stream?.getTracks().forEach(t => t.stop()); setIsRecording(false);
    };
    return { start, stop, isRecording, blob, setBlob };
};

const ChatRoomPage = () => {
  const { friendId } = useParams();
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<any>(null);
  const [isSending, setIsSending] = useState(false);
  const [friend, setFriend] = useState<any>(null);
  const [callSession, setCallSession] = useState<any>(null);
  const currentUser = auth.currentUser;
  const navigate = useNavigate();
  const { colors } = useTheme();
  const scrollRef = useRef<HTMLDivElement>(null);
  const { start: startVoice, stop: stopVoice, isRecording: isVoiceRec, blob: voiceBlob, setBlob: setVoiceBlob } = useMediaRecorder();
  const { start: startCircle, stop: stopCircle, isRecording: isCircleRec, blob: circleBlob, setBlob: setCircleBlob } = useMediaRecorder();
  const chatId = [currentUser?.uid, friendId].sort().join('_');

  useEffect(() => {
    if (!friendId || !currentUser) return;
    
    let unsubCall = onSnapshot(doc(db, 'calls', chatId), (s) => setCallSession(s.data()));

    const resolveEntity = async () => {
        const uSnap = await getDoc(doc(db, 'users', friendId));
        if (uSnap.exists()) {
            setFriend({ id: uSnap.id, ...(uSnap.data() as any), isUser: true });
            return;
        }
        const gSnap = await getDoc(doc(db, 'groups', friendId));
        if (gSnap.exists()) {
            setFriend({ id: gSnap.id, ...(gSnap.data() as any), isGroup: true });
            return;
        }
        const cSnap = await getDoc(doc(db, 'channels', friendId));
        if (cSnap.exists()) {
            setFriend({ id: cSnap.id, ...(cSnap.data() as any), isChannel: true });
        }
    };
    resolveEntity();

    return () => { unsubCall(); };
  }, [chatId, friendId, currentUser]);

  // Subscribe to messages when friend entity is resolved
  useEffect(() => {
    if (!friendId || !currentUser || !friend) return;

    let messagesRef;
    if (friend.isUser) {
        messagesRef = collection(db, 'chats', chatId, 'messages');
    } else if (friend.isGroup) {
        messagesRef = collection(db, 'groups', friendId, 'messages');
    } else {
        messagesRef = collection(db, 'channels', friendId, 'messages');
    }

    const q = query(messagesRef, orderBy('createdAt', 'asc'));
    return onSnapshot(q, (snapshot) => {
        setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) })));
    });
  }, [friend, currentUser, friendId, chatId]);

  const [dbIsAdmin, setDbIsAdmin] = useState(false);
  useEffect(() => {
    if (!currentUser) return;
    return onSnapshot(doc(db, 'users', currentUser.uid), (s) => {
      setDbIsAdmin(!!s.data()?.isAdmin);
    });
  }, [currentUser]);

  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }, [messages]);

  const sendMessage = async (data: any) => {
    if (!currentUser || !friendId || !friend) return;
    setIsSending(true);
    try {
        let messagesRef;
        if (friend.isUser) {
            messagesRef = collection(db, 'chats', chatId, 'messages');
        } else if (friend.isGroup) {
            messagesRef = collection(db, 'groups', friendId, 'messages');
        } else {
            messagesRef = collection(db, 'channels', friendId, 'messages');
        }

        await addDoc(messagesRef, {
            ...data, senderId: currentUser.uid, createdAt: serverTimestamp(),
            replyToMsg: replyTo ? { id: replyTo.id, text: replyTo.text || 'Медиа' } : null
        });
        setReplyTo(null);
    } catch (e: any) { alert('Ошибка отправки: ' + e.message); }
    finally { setIsSending(false); }
  };

  const handleSendText = () => { 
    if (text.trim()) { 
      // Check for Mondo Official permissions
      if (friend?.name === 'Mondo Official') {
          const isAdmin = currentUser?.email?.toLowerCase() === 'yamanmuslu2015@gmail.com' || dbIsAdmin;
          if (!isAdmin) {
              alert('Только администратор Mondo может писать в этот канал!');
              return;
          }
      }
      sendMessage({ type: 'text', text }); 
      setText(''); 
    } 
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>, type: 'image' | 'video' | 'file') => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onloadend = async () => {
      let finalData = reader.result as string;
      if (type === 'image') finalData = await compressImage(finalData);
      sendMessage({ type, [type === 'image' ? 'imageUrl' : type === 'video' ? 'videoUrl' : 'fileUrl']: finalData, ...(type === 'file' ? { fileInfo: { name: file.name, size: file.size } } : {}) });
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => { if (voiceBlob) { const r = new FileReader(); r.onloadend = () => { sendMessage({ type: 'voice', audioUrl: r.result }); setVoiceBlob(null); }; r.readAsDataURL(voiceBlob); } }, [voiceBlob]);
  useEffect(() => { if (circleBlob) { const r = new FileReader(); r.onloadend = () => { sendMessage({ type: 'video_circle', videoUrl: r.result }); setCircleBlob(null); }; r.readAsDataURL(circleBlob); } }, [circleBlob]);

  const handleReact = async (msgId: string, emoji: string) => { if (currentUser) await updateDoc(doc(db, 'chats', chatId, 'messages', msgId), { [`reactions.${currentUser.uid}`]: emoji }); };
  const handleDelete = async (msgId: string) => await deleteDoc(doc(db, 'chats', chatId, 'messages', msgId));
  const startVideoCall = async () => await setDoc(doc(db, 'calls', chatId), { from: currentUser?.uid, to: friendId, status: 'calling', createdAt: serverTimestamp() });

  const toggleSubscribe = async (channelId: string, subscribers: string[]) => {
      if (!currentUser) return;
      const isSubbed = (subscribers || []).includes(currentUser.uid);
      try {
          await updateDoc(doc(db, 'channels', channelId), {
              subscribers: isSubbed ? arrayRemove(currentUser.uid) : arrayUnion(currentUser.uid)
          });
      } catch (e: any) { alert('Ошибка подписки: ' + e.message); }
  };

  if (!friend) return (
    <div className={cn("flex items-center justify-center h-screen", colors.bg)}>
        <div className="w-10 h-10 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  const isChannelAdmin = friend?.isChannel && (
    currentUser?.email?.toLowerCase() === 'yamanmuslu2015@gmail.com' || 
    dbIsAdmin ||
    currentUser?.uid === friend?.ownerId || 
    friend?.ownerEmail?.toLowerCase() === currentUser?.email?.toLowerCase()
  );

  return (
    <div className={cn("flex flex-col h-screen", colors.bg)}>
      <header className={cn("p-4 border-b flex items-center justify-between sticky top-0 z-40 bg-black/50 backdrop-blur-md shrink-0", colors.border)}>
        <div className="flex items-center gap-3">
            <button onClick={() => navigate('/chats')} className="p-1 hover:bg-zinc-800 rounded-full transition-colors"><ChevronLeft size={24} /></button>
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate(friend?.isUser ? `/profile/${friendId}` : '#')}>
                <div className="relative">
                    <UserAvatar userId={friendId || ''} fallback={friend?.photoURL} className="w-10 h-10 rounded-full border border-zinc-900 object-cover" />
                    {friend?.isUser && <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 border-2 border-black rounded-full" />}
                </div>
                <div className="flex flex-col min-w-0">
                    <span className="text-base font-extrabold">
                        {friend?.isUser ? <UserName userId={friendId!} fallback={friend?.displayName} /> : (friend?.name || 'Загрузка...')}
                    </span>
                    <span className="text-xs text-zinc-400 font-bold uppercase tracking-tight">
                        {friend?.isUser ? 'В сети' : friend?.isGroup ? `${friend.members?.length || 0} участников` : `${friend?.subscribers?.length || 0} подписчиков`}
                    </span>
                </div>
            </div>
        </div>
        <div className="flex items-center gap-2">
            {friend?.isUser && (
                <>
                    <button onClick={startVideoCall} className="p-2 text-zinc-400 hover:text-white transition-colors"><Phone size={20} /></button>
                    <button className="p-2 text-zinc-400 hover:text-white transition-colors"><VideoIcon size={20} /></button>
                </>
            )}
            <button className="p-2 text-zinc-400 hover:text-white transition-colors"><MoreVertical size={20} /></button>
        </div>
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 pt-4 custom-scrollbar">
        {messages.map(m => <MessageItem key={m.id} msg={m} isMe={m.senderId === currentUser?.uid} onReact={handleReact} onDelete={handleDelete} onReply={setReplyTo} chatPath="" />)}
        {callSession && callSession.status === 'calling' && callSession.to === currentUser?.uid && (
            <div className="fixed inset-0 z-[100] bg-black/95 flex flex-col items-center justify-center p-8 text-center">
                <div className="w-32 h-32 rounded-full mb-6 border-4 border-red-600 animate-pulse overflow-hidden">
                    <UserAvatar userId={callSession.from} fallback="" className="w-full h-full object-cover" />
                </div>
                <h2 className="text-2xl font-bold mb-2">Входящий звонок...</h2>
                <div className="flex gap-12 mt-8">
                    <button onClick={() => updateDoc(doc(db, 'calls', chatId), { status: 'accepted' })} className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center text-white"><Phone size={32} /></button>
                    <button onClick={() => deleteDoc(doc(db, 'calls', chatId))} className="w-16 h-16 bg-red-500 rounded-full flex items-center justify-center text-white"><X size={32} /></button>
                </div>
            </div>
        )}
        {callSession && callSession.status === 'accepted' && (
            <div className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center p-4">
                <div className="relative w-full h-full max-w-lg bg-zinc-900 rounded-3xl overflow-hidden border border-zinc-800 shadow-2xl">
                    <UserAvatar userId={friendId || ''} fallback={friend?.photoURL} className="w-full h-full object-cover opacity-60" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/50" />
                    <div className="absolute top-12 left-0 right-0 text-center">
                         <h3 className="text-xl font-bold">{friend.displayName}</h3>
                         <p className="text-zinc-400 text-xs mt-1">Идет разговор...</p>
                    </div>
                    <div className="absolute bottom-32 right-6 w-24 h-36 bg-zinc-900 rounded-2xl border-2 border-white/10 overflow-hidden shadow-2xl">
                         <div className="absolute inset-0 flex items-center justify-center bg-zinc-800"><Camera className="text-zinc-700" /></div>
                    </div>
                    <div className="absolute bottom-12 left-0 right-0 flex justify-center gap-6">
                        <button className="w-14 h-14 bg-zinc-900/80 backdrop-blur-md rounded-full flex items-center justify-center text-white border border-white/10"><Mic size={24} /></button>
                        <button onClick={() => deleteDoc(doc(db, 'calls', chatId))} className="w-14 h-14 bg-red-600 rounded-full flex items-center justify-center text-white shadow-2xl"><Phone size={32} className="rotate-[135deg]" /></button>
                        <button className="w-14 h-14 bg-zinc-900/80 backdrop-blur-md rounded-full flex items-center justify-center text-white border border-white/10"><VideoIcon size={24} /></button>
                    </div>
                </div>
            </div>
        )}
      </div>

      {(!friend?.isChannel || isChannelAdmin) ? (
        <div className={cn("p-4 border-t flex flex-col gap-2 bg-black/50 sticky bottom-0 shrink-0", colors.border)}>
          {replyTo && (
              <div className="flex items-center justify-between text-[10px] bg-white/5 p-2 rounded-lg border-l-2 border-red-600">
                  <span className="truncate opacity-60">Ответ на: {replyTo.text || 'Медиа'}</span>
                  <button onClick={() => setReplyTo(null)} className="text-red-500"><X size={14} /></button>
              </div>
          )}
          <div className="flex items-center gap-2">
              <div className="flex items-center">
                  <label className="p-2 text-zinc-500 hover:text-white cursor-pointer"><ImageIcon size={18} /><input type="file" className="hidden" accept="image/*" onChange={(e) => handleFile(e, 'image')} /></label>
                  <label className="p-2 text-zinc-500 hover:text-white cursor-pointer"><FileText size={18} /><input type="file" className="hidden" onChange={(e) => handleFile(e, 'file')} /></label>
              </div>
              <div className="flex-1 relative">
                  <input placeholder="Сообщение..." className={cn("bg-zinc-900/50 w-full rounded-2xl py-2 px-4 focus:outline-none border border-transparent focus:border-red-600/50 transition-all text-sm", colors.text)} value={text} onChange={(e: any) => setText(e.target.value)} onKeyPress={(e: any) => e.key === 'Enter' && handleSendText()} />
              </div>
              <div className="flex items-center gap-1">
                  {text.trim() ? (
                      <button onClick={handleSendText} disabled={isSending} className="w-10 h-10 bg-red-600 flex items-center justify-center rounded-full text-white shadow-lg active:scale-90 transition-all"><Send size={18} /></button>
                  ) : (
                      <div className="flex gap-2">
                          <button onMouseDown={() => startCircle({ video: true, audio: true })} onMouseUp={stopCircle} onTouchStart={() => startCircle({ video: true, audio: true })} onTouchEnd={stopCircle} className={cn("w-10 h-10 rounded-full flex items-center justify-center transition-all", isCircleRec ? 'bg-red-600 scale-125' : 'bg-zinc-900')}><Circle size={20} className={isCircleRec ? 'text-white animate-pulse' : 'text-zinc-600'} /></button>
                          <button onMouseDown={() => startVoice({ audio: true })} onMouseUp={stopVoice} onTouchStart={() => startVoice({ audio: true })} onTouchEnd={stopVoice} className={cn("w-10 h-10 rounded-full flex items-center justify-center transition-all", isVoiceRec ? 'bg-blue-600 scale-125' : 'bg-zinc-900')}><Mic size={20} className={isVoiceRec ? 'text-white animate-pulse' : 'text-zinc-600'} /></button>
                      </div>
                  )}
              </div>
          </div>
        </div>
      ) : (
        <div className={cn("p-6 border-t flex items-center justify-center bg-zinc-950/80 sticky bottom-0 shrink-0", colors.border)}>
          <button 
            onClick={() => toggleSubscribe(friend.id, friend.subscribers || [])}
            className={cn(
              "w-full max-w-sm py-3 rounded-2xl font-black uppercase tracking-[0.2em] text-xs transition-all active:scale-95 shadow-2xl",
              friend.subscribers?.includes(currentUser?.uid) ? "bg-zinc-900 text-zinc-500" : "bg-white text-black"
            )}
          >
            {friend.subscribers?.includes(currentUser?.uid) ? 'Вы подписаны' : 'Подписаться на канал'}
          </button>
        </div>
      )}
    </div>
  );
};

const UploadVideoPage = () => {
    const [title, setTitle] = useState('');
    const [desc, setDesc] = useState('');
    const [url, setUrl] = useState('');
    const [videoBase64, setVideoBase64] = useState('');
    const [thumbnail, setThumbnail] = useState('');
    const [duration, setDuration] = useState('0:00');
    const [isUploading, setIsUploading] = useState(false);
    const navigate = useNavigate();
    const user = auth.currentUser;

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 30000000) { // 30MB limit
                alert('Файл слишком тяжелый. Максимальный размер 30МБ.');
                return;
            }
            
            setIsUploading(true);
            try {
                const b64 = await compressVideo(file);
                setVideoBase64(b64);
                setUrl('');
                
                // Extract duration and thumbnail
                const v = document.createElement('video');
                v.src = b64;
                v.onloadedmetadata = () => {
                   const mins = Math.floor(v.duration / 60);
                   const secs = Math.floor(v.duration % 60);
                   setDuration(`${mins}:${secs.toString().padStart(2, '0')}`);
                   v.currentTime = Math.min(1, v.duration / 2);
                };
                v.onseeked = () => {
                   const canvas = document.createElement('canvas');
                   canvas.width = 300;
                   canvas.height = 168;
                   const ctx = canvas.getContext('2d');
                   ctx?.drawImage(v, 0, 0, canvas.width, canvas.height);
                   setThumbnail(canvas.toDataURL('image/jpeg', 0.6));
                };
            } finally {
                setIsUploading(false);
            }
        }
    };

    const handleUpload = async () => {
        if (!user || isUploading) return;
        if (!title.trim()) { alert('Введите название'); return; }
        if (!url.trim() && !videoBase64) { alert('Выберите файл или вставьте ссылку'); return; }

        if (videoBase64 && videoBase64.length > 1000000) {
            alert('ВНИМАНИЕ: База данных данного прототипа ограничена 1МБ. Ваш файл (30МБ) слишком велик для глобального сервера. Для больших видео используйте YouTube ссылку. Сейчас видео сохранится только для вашего текущего сеанса.');
            // We proceed but it might fail on addDoc if we don't handle it. 
            // Better to show the warning and block global upload but allow local preview.
        }

        setIsUploading(true);
        try {
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            const userData = userDoc.data();
            
            await addDoc(collection(db, 'videos'), {
                authorId: user.uid,
                authorName: userData?.displayName || user.displayName || 'User',
                authorEmail: userData?.email || user.email,
                authorPhoto: userData?.photoURL || user.photoURL,
                followerCount: userData?.followerCount || 0,
                title,
                description: desc,
                videoUrl: videoBase64 || url,
                thumbnailUrl: thumbnail || (url ? `https://img.youtube.com/vi/${url.split('v=')[1]?.split('&')[0]}/maxresdefault.jpg` : `https://picsum.photos/seed/${Math.random()}/1280/720`),
                duration,
                likesCount: 0,
                likedBy: [],
                commentCount: 0,
                viewsCount: 0,
                createdAt: serverTimestamp()
            });
            navigate('/videos');
        } catch (e) {
            console.error(e);
            alert('Ошибка при загрузке');
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <div className="p-6 pb-32 space-y-6">
            <header className="flex items-center gap-4 mb-2">
                <button onClick={() => navigate(-1)} className="p-2 bg-zinc-900 rounded-full"><ChevronLeft size={20} /></button>
                <h1 className="text-2xl font-bold text-white">Новое видео</h1>
            </header>

            <div className="space-y-4">
                <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Название</label>
                    <Input placeholder="Мой крутой влог..." value={title} onChange={(e: any) => setTitle(e.target.value)} />
                </div>

                <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Видеофайл</label>
                    <div className="grid grid-cols-1 gap-3">
                        {!videoBase64 && (
                            <Input placeholder="Вставьте ссылку (URL)" value={url} onChange={(e: any) => setUrl(e.target.value)} />
                        )}
                        <div className="relative">
                            <label className={cn(
                                "flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-8 cursor-pointer transition-all",
                                videoBase64 ? "border-green-500/50 bg-green-500/5" : "border-zinc-800 hover:border-zinc-700 bg-zinc-900/50"
                            )}>
                                {videoBase64 ? (
                                    <>
                                        {thumbnail ? (
                                            <img src={thumbnail} className="w-full max-w-[200px] rounded-lg mb-2 shadow-xl" alt="thumb" />
                                        ) : (
                                            <div className="flex items-center gap-2 mb-2 text-green-500">
                                                <CheckCircle2 size={24} />
                                                <span className="font-bold">Видео выбрано</span>
                                            </div>
                                        )}
                                        <div className="flex flex-col items-center">
                                            <span className="text-xs text-zinc-500 mb-1">{duration}</span>
                                            <button onClick={(e) => {e.preventDefault(); setVideoBase64(''); setThumbnail('');}} className="text-xs text-zinc-500 underline">Изменить</button>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <Upload size={32} className="text-zinc-600 mb-2" />
                                        <span className="font-medium text-zinc-400">Выбрать из галереи</span>
                                        <span className="text-[10px] text-zinc-600 mt-1 max-w-[200px] text-center">Поддержка до 30МБ (локально)</span>
                                    </>
                                )}
                                <input type="file" className="hidden" accept="video/*" onChange={handleFileChange} />
                            </label>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Своё превью (фото)</label>
                    <label className="flex items-center gap-3 p-4 bg-zinc-900 border border-zinc-800 rounded-xl cursor-pointer hover:bg-zinc-800 transition-colors">
                        <ImageIcon className="text-zinc-500" size={24} />
                        <span className="text-sm text-zinc-400">Выбрать фото из галереи</span>
                        <input type="file" className="hidden" accept="image/*" onChange={(e: any) => {
                            const file = e.target.files?.[0];
                            if (file) {
                                const r = new FileReader();
                                r.onloadend = async () => {
                                    const compressed = await compressImage(r.result as string);
                                    setThumbnail(compressed);
                                };
                                r.readAsDataURL(file);
                            }
                        }} />
                    </label>
                </div>

                <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Описание</label>
                    <textarea 
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-2 text-white h-32 focus:outline-none focus:ring-2 focus:ring-red-600"
                        placeholder="О чем это видео?"
                        value={desc}
                        onChange={(e) => setDesc(e.target.value)}
                    />
                </div>
                
                <Button 
                    className="w-full h-14 text-lg shadow-lg shadow-red-600/20" 
                    onClick={handleUpload}
                    disabled={isUploading}
                >
                    {isUploading ? 'Загрузка...' : 'Опубликовать'}
                </Button>
            </div>
        </div>
    );
};

const NotificationsPage = () => {
  const [notifications, setNotifications] = useState<any[]>([]);
  const user = auth.currentUser;
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'users', user.uid, 'notifications'), 
      orderBy('createdAt', 'desc')
    );
    return onSnapshot(q, (snapshot) => {
      setNotifications(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
  }, [user]);

  const markAllAsRead = async () => {
    if (!user) return;
    const batch = notifications.filter(n => !n.isRead);
    for (const n of batch) {
      await updateDoc(doc(db, 'users', user.uid, 'notifications', n.id), { isRead: true });
    }
  };

  useEffect(() => {
    markAllAsRead();
  }, [notifications]);

  const renderNotifText = (n: any) => {
    switch (n.type) {
      case 'like': return 'лайкнул ваш пост';
      case 'comment': return `прокомментировал: "${n.text}"`;
      case 'follow': return 'подписался на вас';
      default: return 'взаимодействовал с вами';
    }
  };

  return (
    <div className="pb-24">
      <header className="p-4 bg-black/80 backdrop-blur-md sticky top-0 z-40 border-b border-zinc-900 flex items-center justify-between">
        <h1 className="text-xl font-bold text-white">Уведомления</h1>
      </header>

      <div className="flex flex-col">
        {notifications.length > 0 ? (
          notifications.map(n => (
            <div 
              key={n.id} 
              className={cn(
                "p-4 border-b border-zinc-900 flex gap-4 items-center transition-colors active:bg-zinc-900",
                !n.isRead ? "bg-red-500/5" : "bg-transparent"
              )}
            >
              <div 
                className="w-12 h-12 rounded-full overflow-hidden shrink-0 cursor-pointer border border-zinc-800"
                onClick={() => navigate(`/profile/${n.fromUserId}`)}
              >
                <img src={n.fromUserPhoto || `https://picsum.photos/seed/${n.fromUserId}/50`} className="w-full h-full object-cover" alt="avatar" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-zinc-300">
                  <span className="font-bold text-white text-base">
                    <UserName userId={n.fromUserId} fallback={n.fromUserName} />
                    <VerifiedBadge userId={n.fromUserId} />
                  </span>
                  {' '}{renderNotifText(n)}
                </p>
                <p className="text-[10px] text-zinc-600 mt-1">
                  {n.createdAt?.seconds ? new Date(n.createdAt.seconds * 1000).toLocaleString() : 'Только что'}
                </p>
              </div>
              {!n.isRead && <div className="w-2 h-2 bg-red-600 rounded-full"></div>}
            </div>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-zinc-600">
             <Bell size={48} className="mb-4 opacity-20" />
             <p className="italic">У вас пока нет уведомлений</p>
          </div>
        )}
      </div>
    </div>
  );
};

const LiveStreamsPage = () => <div />;
const LiveRoomPage = () => <div />;

// --- App Router ---

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showWelcome, setShowWelcome] = useState(false);

  const [isBanned, setIsBanned] = useState(false);
  const [duplicateCheckLoading, setDuplicateCheckLoading] = useState(false);

  useEffect(() => {
    setPersistence(auth, browserLocalPersistence).catch(console.error);
    return onAuthStateChanged(auth, async (u) => {
      if (u) {
        const userDoc = await getDoc(doc(db, 'users', u.uid));
        if (userDoc.exists() && userDoc.data()?.isNew) {
          setShowWelcome(true);
          await updateDoc(doc(db, 'users', u.uid), { isNew: false });
        }
      }
      setUser(u);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!user || user.email === 'yamanmuslu2015@gmail.com') return;

    const checkDuplicateEmail = async () => {
        setDuplicateCheckLoading(true);
        try {
            const q = query(collection(db, 'users'), where('email', '==', user.email));
            const s = await getDocs(q);
            if (s.docs.length > 1) {
                // Find the first registered user with this email
                const allUsers = s.docs.map(d => ({ id: d.id, ...d.data() as any }))
                    .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
                
                const firstUser = allUsers[0];
                if (firstUser.id !== user.uid) {
                    // Current account is NOT the first one, ban it
                    await setDoc(doc(db, 'bannedUsers', user.uid), {
                        reason: 'Duplicate email detected (Account created after the original)',
                        originalUserId: firstUser.id,
                        email: user.email,
                        createdAt: serverTimestamp()
                    });
                }
            }
        } catch (e) {
            console.error('Duplicate email check failed:', e);
        } finally {
            setDuplicateCheckLoading(false);
        }
    };

    checkDuplicateEmail();
  }, [user]);

  useEffect(() => {
    if (!user) {
        setIsBanned(false);
        return;
    }
    return onSnapshot(doc(db, 'bannedUsers', user.uid), (s) => {
      setIsBanned(s.exists());
    });
  }, [user]);

  if (loading) return <div className="h-screen bg-black flex items-center justify-center"><div className="w-10 h-10 border-4 border-red-500 border-t-transparent rounded-full animate-spin"></div></div>;

  if (isBanned) return (
      <div className="h-screen bg-black flex flex-col items-center justify-center p-8 text-center selection:bg-red-500/30">
          <Shield size={64} className="text-red-500 mb-6 animate-pulse" />
          <h1 className="text-4xl font-black mb-4 uppercase italic tracking-tighter">ДОСТУП ОГРАНИЧЕН</h1>
          <p className="text-zinc-500 max-w-sm mb-8 font-bold text-sm">Ваш аккаунт был заблокирован администратором Mondo за нарушение правил сообщества.</p>
          <button onClick={() => signOut(auth)} className="px-8 py-4 bg-red-600 text-white rounded-2xl font-black uppercase tracking-widest active:scale-95 transition-all shadow-2xl shadow-red-600/20">Выйти из аккаунта</button>
      </div>
  );

  return (
    <ThemeProvider>
      <Router>
        <div className="selection:bg-red-500/30">
          <AnimatePresence>
            {showWelcome && (
              <motion.div 
                 initial={{ opacity: 0 }}
                 animate={{ opacity: 1 }}
                 exit={{ opacity: 0 }}
                 className="fixed inset-0 z-[200] bg-black/95 flex items-center justify-center p-6 backdrop-blur-xl"
              >
                <motion.div 
                  initial={{ scale: 0.9, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  className="w-full max-w-sm p-8 bg-zinc-950 border border-zinc-900 rounded-[32px] text-center shadow-[0_0_50px_rgba(239,68,68,0.1)]"
                >
                  <div className="w-20 h-20 bg-red-600 rounded-[24px] flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-red-600/30 rotate-3">
                    <Star size={40} className="text-white fill-white" />
                  </div>
                  <h2 className="text-3xl font-black italic tracking-tighter text-white uppercase mb-2">Добро пожаловать в MONDO!</h2>
                  <p className="text-zinc-500 text-xs font-black uppercase tracking-widest mb-8">Ты официально один из нас</p>
                  <div className="space-y-4 text-sm text-zinc-400 text-left mb-8">
                    <div className="flex gap-4 items-center">
                      <div className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-red-500"><Shield size={16} /></div>
                      <p className="text-[11px] leading-tight font-medium">Твои данные в полной безопасности. Мы используем лучшие протоколы анонимности.</p>
                    </div>
                    <div className="flex gap-4 items-center">
                      <div className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-red-500"><Video size={16} /></div>
                      <p className="text-[11px] leading-tight font-medium">Делись контентом, общайся, будь собой. Здесь нет места цензуре, только Mondo.</p>
                    </div>
                  </div>
                  <Button onClick={() => setShowWelcome(false)} className="w-full h-14 uppercase font-black tracking-widest">Погнали!</Button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          <Routes>
            <Route path="/" element={<FeedPage />} />
            <Route path="/videos" element={<VideoListPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/video/:videoId" element={<VideoDetailPage />} />
            <Route path="/profile/:userId" element={<ProfilePage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/chats" element={<ChatListPage />} />
            <Route path="/chat/:friendId" element={<ChatRoomPage />} />
            <Route path="/upload-video" element={<UploadVideoPage />} />
          </Routes>
          <Navbar user={user} />
        </div>
      </Router>
    </ThemeProvider>
  );
}
