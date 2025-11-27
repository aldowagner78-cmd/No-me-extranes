import React, { useState, useEffect, useRef } from 'react';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  serverTimestamp,
  updateDoc,
  doc,
  deleteDoc,
  where,
  getDocs
} from 'firebase/firestore';
import { db } from '../../firebase';
import VoiceRecorder from './VoiceRecorder';
import { Send, ArrowLeft, Smile, Trash2, MoreVertical, Reply } from 'lucide-react';

const ChatRoom = ({ user, userProfile, conversation, onBack, conversationName }) => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [showVoiceRecorder, setShowVoiceRecorder] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [showQuickReactions, setShowQuickReactions] = useState(null);
  const messagesEndRef = useRef(null);

  const quickEmojis = ['❤️', '👍', '😂', '😮', '😢', '🎉'];

  useEffect(() => {
    if (!conversation?.id) return;

    const q = query(
      collection(db, 'conversations', conversation.id, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setMessages(msgs);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    });

    return () => unsubscribe();
  }, [conversation?.id]);

  // Auto-reset después de 48 horas
  useEffect(() => {
    if (!conversation?.id || messages.length === 0) return;

    const checkOldMessages = async () => {
      const now = Date.now();
      const fortyEightHours = 48 * 60 * 60 * 1000;

      for (const msg of messages) {
        const msgTime = msg.createdAt?.toMillis?.() || 0;
        if (now - msgTime > fortyEightHours) {
          try {
            await deleteDoc(doc(db, 'conversations', conversation.id, 'messages', msg.id));
          } catch (error) {
            console.error('Error deleting old message:', error);
          }
        }
      }
    };

    checkOldMessages();
  }, [messages, conversation?.id]);

  const sendMessage = async (e) => {
    e?.preventDefault();
    if (!newMessage.trim() && !replyingTo) return;

    const messageData = {
      text: newMessage,
      type: 'text',
      sender: user.uid,
      senderName: userProfile?.name || 'Alguien',
      senderAvatar: userProfile?.avatar || '👤',
      createdAt: serverTimestamp(),
      reactions: {},
      replyTo: replyingTo ? {
        id: replyingTo.id,
        text: replyingTo.text,
        senderName: replyingTo.senderName
      } : null
    };

    await addDoc(collection(db, 'conversations', conversation.id, 'messages'), messageData);
    
    // Actualizar última actividad de la conversación
    await updateDoc(doc(db, 'conversations', conversation.id), {
      lastMessage: newMessage.substring(0, 50),
      updatedAt: serverTimestamp()
    });

    setNewMessage('');
    setReplyingTo(null);
  };

  const addReaction = async (messageId, emoji) => {
    const messageRef = doc(db, 'conversations', conversation.id, 'messages', messageId);
    const message = messages.find(m => m.id === messageId);
    
    const reactions = message.reactions || {};
    const userReactions = reactions[user.uid] || [];
    
    if (userReactions.includes(emoji)) {
      reactions[user.uid] = userReactions.filter(e => e !== emoji);
    } else {
      reactions[user.uid] = [...userReactions, emoji];
    }

    await updateDoc(messageRef, { reactions });
    setShowQuickReactions(null);
  };

  const clearChatLocally = () => {
    if (confirm('¿Vaciar el chat? (Solo se borrará en tu dispositivo)')) {
      // Implementar lógica de borrado local o marcar como oculto
      // Por ahora, simplemente limpiamos la vista
      setMessages([]);
    }
  };

  const getReactionCount = (reactions) => {
    if (!reactions) return {};
    const counts = {};
    Object.values(reactions).forEach(userReactions => {
      userReactions.forEach(emoji => {
        counts[emoji] = (counts[emoji] || 0) + 1;
      });
    });
    return counts;
  };

  return (
    <div className="chat-room">
      <div className="chat-room-header">
        <button onClick={onBack} className="back-btn">
          <ArrowLeft size={20} />
        </button>
        <h3>{conversationName}</h3>
        <button onClick={clearChatLocally} className="icon-btn" title="Vaciar chat">
          <Trash2 size={18} />
        </button>
      </div>

      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="empty-chat">
            <p>Aún no hay mensajes</p>
            <p>¡Envía el primero!</p>
          </div>
        )}
        {messages.map((msg) => {
          const isMe = msg.sender === user.uid;
          const reactionCounts = getReactionCount(msg.reactions);
          
          return (
            <div key={msg.id} className={`message ${isMe ? 'sent' : 'received'} ${msg.type === 'audio' ? 'audio-msg' : ''}`}>
              {!isMe && <span className="msg-avatar">{msg.senderAvatar}</span>}
              <div className="msg-content">
                {!isMe && <span className="msg-name">{msg.senderName}</span>}
                
                {msg.replyTo && (
                  <div className="msg-reply-preview">
                    <Reply size={12} />
                    <span>{msg.replyTo.senderName}: {msg.replyTo.text?.substring(0, 30)}...</span>
                  </div>
                )}

                {msg.type === 'audio' ? (
                  <audio src={msg.audioUrl} controls className="audio-message" />
                ) : (
                  <p>{msg.text}</p>
                )}
                
                <div className="msg-footer">
                  <span className="time">
                    {msg.createdAt?.toDate?.()?.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) || 'Ahora'}
                  </span>
                  <button 
                    onClick={() => setShowQuickReactions(showQuickReactions === msg.id ? null : msg.id)}
                    className="reaction-btn"
                  >
                    <Smile size={14} />
                  </button>
                  {!isMe && (
                    <button 
                      onClick={() => setReplyingTo(msg)}
                      className="reply-btn"
                      title="Responder"
                    >
                      <Reply size={14} />
                    </button>
                  )}
                </div>

                {showQuickReactions === msg.id && (
                  <div className="quick-reactions">
                    {quickEmojis.map(emoji => (
                      <button 
                        key={emoji}
                        onClick={() => addReaction(msg.id, emoji)}
                        className="quick-reaction-btn"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                {Object.keys(reactionCounts).length > 0 && (
                  <div className="msg-reactions">
                    {Object.entries(reactionCounts).map(([emoji, count]) => (
                      <span key={emoji} className="reaction-badge">
                        {emoji} {count}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {replyingTo && (
        <div className="replying-to-banner">
          <div>
            <Reply size={14} />
            <span>Respondiendo a {replyingTo.senderName}</span>
          </div>
          <button onClick={() => setReplyingTo(null)}>✕</button>
        </div>
      )}

      {showVoiceRecorder ? (
        <VoiceRecorder 
          user={user}
          userProfile={userProfile}
          conversationId={conversation.id}
          onClose={() => setShowVoiceRecorder(false)}
        />
      ) : (
        <form onSubmit={sendMessage} className="chat-input-form">
          <button 
            type="button"
            onClick={() => setShowVoiceRecorder(true)}
            className="voice-btn"
            title="Nota de voz"
          >
            🎤
          </button>
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Escribe algo bonito..."
          />
          <button type="submit" className="send-btn">
            <Send size={20} />
          </button>
        </form>
      )}
    </div>
  );
};

export default ChatRoom;
