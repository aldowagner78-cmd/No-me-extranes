import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, orderBy } from 'firebase/firestore';
import { db } from '../../firebase';
import ChatRoom from './ChatRoom';
import { MessageCircle, Plus, Users, X, Minimize2, Maximize2 } from 'lucide-react';

const ChatLayout = ({ user, userProfile, allUsers }) => {
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [isMinimized, setIsMinimized] = useState(false);

  useEffect(() => {
    if (!user) return;
    
    const q = query(
      collection(db, 'conversations'),
      where('participants', 'array-contains', user.uid),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const convos = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setConversations(convos);
    });

    return () => unsubscribe();
  }, [user]);

  const createConversation = async () => {
    if (selectedUsers.length === 0) return;

    const participants = [user.uid, ...selectedUsers];
    const type = selectedUsers.length === 1 ? 'private' : 'group';
    
    const participantNames = participants
      .map(uid => allUsers.find(u => u.id === uid)?.name || 'Usuario')
      .join(', ');

    const convoData = {
      participants,
      type,
      name: type === 'group' ? participantNames : null,
      lastMessage: null,
      updatedAt: serverTimestamp(),
      createdAt: serverTimestamp()
    };

    const docRef = await addDoc(collection(db, 'conversations'), convoData);
    setActiveConversation({ id: docRef.id, ...convoData });
    setShowNewChatModal(false);
    setSelectedUsers([]);
  };

  const toggleUserSelection = (userId) => {
    setSelectedUsers(prev => 
      prev.includes(userId) 
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  const getConversationName = (convo) => {
    if (convo.type === 'group') return convo.name;
    const otherUserId = convo.participants.find(uid => uid !== user.uid);
    const otherUser = allUsers.find(u => u.id === otherUserId);
    return otherUser?.name || 'Usuario';
  };

  const getConversationAvatar = (convo) => {
    if (convo.type === 'group') return '👥';
    const otherUserId = convo.participants.find(uid => uid !== user.uid);
    const otherUser = allUsers.find(u => u.id === otherUserId);
    return otherUser?.avatar || '👤';
  };

  if (isMinimized) {
    return (
      <div className="chat-bubble-minimized" onClick={() => setIsMinimized(false)}>
        <MessageCircle size={24} />
        {conversations.some(c => c.unreadCount > 0) && <div className="unread-badge" />}
      </div>
    );
  }

  return (
    <div className={`chat-layout ${activeConversation ? 'chat-open' : ''}`}>
      <div className="chat-layout-header">
        <h3>
          <MessageCircle size={20} />
          Mensajes
        </h3>
        <div className="chat-header-actions">
          <button onClick={() => setShowNewChatModal(true)} className="icon-btn">
            <Plus size={20} />
          </button>
          <button onClick={() => setIsMinimized(true)} className="icon-btn">
            <Minimize2 size={20} />
          </button>
        </div>
      </div>

      {!activeConversation ? (
        <div className="conversations-list">
          {conversations.length === 0 ? (
            <div className="empty-conversations">
              <MessageCircle size={48} />
              <p>No hay conversaciones</p>
              <button onClick={() => setShowNewChatModal(true)} className="start-chat-btn">
                <Plus size={18} />
                Iniciar Chat
              </button>
            </div>
          ) : (
            conversations.map(convo => (
              <div 
                key={convo.id} 
                className="conversation-item"
                onClick={() => setActiveConversation(convo)}
              >
                <div className="conversation-avatar">{getConversationAvatar(convo)}</div>
                <div className="conversation-info">
                  <div className="conversation-name">{getConversationName(convo)}</div>
                  <div className="conversation-last-message">
                    {convo.lastMessage || 'Sin mensajes'}
                  </div>
                </div>
                {convo.type === 'group' && (
                  <span className="group-badge">
                    <Users size={14} />
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <ChatRoom 
          user={user}
          userProfile={userProfile}
          conversation={activeConversation}
          onBack={() => setActiveConversation(null)}
          conversationName={getConversationName(activeConversation)}
        />
      )}

      {showNewChatModal && (
        <div className="modal-overlay" onClick={() => setShowNewChatModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Nuevo Chat</h3>
              <button onClick={() => setShowNewChatModal(false)} className="icon-btn">
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <p className="modal-instruction">Selecciona uno o más usuarios:</p>
              <div className="users-selection-list">
                {allUsers
                  .filter(u => u.id !== user.uid)
                  .map(u => (
                    <div 
                      key={u.id} 
                      className={`user-selection-item ${selectedUsers.includes(u.id) ? 'selected' : ''}`}
                      onClick={() => toggleUserSelection(u.id)}
                    >
                      <span className="user-avatar">{u.avatar}</span>
                      <span className="user-name">{u.name}</span>
                      {selectedUsers.includes(u.id) && <span className="check-mark">✓</span>}
                    </div>
                  ))}
              </div>
            </div>
            <div className="modal-footer">
              <button 
                onClick={createConversation} 
                className="create-chat-btn"
                disabled={selectedUsers.length === 0}
              >
                Crear Chat {selectedUsers.length > 1 && `(${selectedUsers.length} personas)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatLayout;
