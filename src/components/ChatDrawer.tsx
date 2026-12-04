import { useEffect, useState } from 'react';
import {
  Ban,
  FileText,
  Flag,
  Image as ImageIcon,
  Send,
  Video,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { Conversation, UserProfile } from '../types/rituals';
import { EditorialImage } from './BrandMark';

interface ChatDrawerProps {
  user: UserProfile;
  initialConversationId?: string | null;
  onClose: () => void;
}

export function ChatDrawer({
  user,
  initialConversationId,
  onClose,
}: ChatDrawerProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<{
    name: string;
    type: 'image' | 'pdf';
  } | null>(null);
  const [videoNotice, setVideoNotice] = useState(false);

  useEffect(() => {
    api.getConversations().then((res) => {
      setConversations(res.conversations);
      if (
        initialConversationId &&
        res.conversations.some((c) => c.id === initialConversationId)
      ) {
        setActiveId(initialConversationId);
      } else if (res.conversations[0]) {
        setActiveId(res.conversations[0].id);
      }
    });
  }, [initialConversationId]);

  const active = conversations.find((c) => c.id === activeId);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || (!text.trim() && !attachment)) return;
    const res = await api.sendMessage(active.id, {
      text,
      attachmentName: attachment?.name,
      attachmentType: attachment?.type,
    });
    setConversations((prev) =>
      prev.map((c) => (c.id === res.conversation.id ? res.conversation : c))
    );
    setText('');
    setAttachment(null);
  };

  const handleModerate = async (action: 'block' | 'unblock' | 'report') => {
    if (!active) return;
    const res = await api.moderateConversation(active.id, action);
    setConversations((prev) =>
      prev.map((c) => (c.id === res.conversation.id ? res.conversation : c))
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#292A28]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Conversations"
    >
      <div className="bg-[#FAF9F6] w-full max-w-4xl h-[88vh] rounded-t-3xl sm:rounded-3xl border border-[#E9DCC5] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 bg-white border-b border-[#E9DCC5] flex items-center justify-between">
          <span className="text-sm font-semibold text-[#292A28]">
            Messages & Consultations
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close messages"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
          {/* Conversation List */}
          <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#E9DCC5] bg-white overflow-y-auto max-h-40 md:max-h-none">
            {conversations.length === 0 ? (
              <p className="p-5 text-xs text-[#77746F]">
                No conversations yet. Start a message from any practitioner profile.
              </p>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setActiveId(conv.id)}
                  className={`w-full text-left p-4 border-b border-[#E9DCC5]/70 flex items-center gap-3 transition-colors ${
                    conv.id === activeId ? 'bg-[#FAF9F6]' : 'hover:bg-[#FAF9F6]/60'
                  }`}
                >
                  <EditorialImage
                    imageKey={conv.practitionerImageKey}
                    alt={conv.practitionerName}
                    className="w-11 h-11 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#292A28] truncate">
                      {conv.practitionerName}
                    </p>
                    <p className="text-xs text-[#77746F] truncate">
                      {conv.subject}
                    </p>
                  </div>
                </button>
              ))
            )}
          </aside>

          {/* Active Thread */}
          <div className="md:col-span-8 flex flex-col min-h-0">
            {active ? (
              <>
                <div className="px-4 py-3 bg-white border-b border-[#E9DCC5] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#292A28]">
                      {active.practitionerName}
                    </p>
                    <p className="text-xs text-[#77746F]">{active.subject}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setVideoNotice((v) => !v)}
                      className="min-h-[38px] px-3 rounded-lg border border-[#E9DCC5] bg-[#FAF9F6] text-xs font-medium text-[#292A28] inline-flex items-center gap-1.5"
                    >
                      <Video className="w-3.5 h-3.5 text-[#A9563F]" />
                      Video Link
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleModerate(active.blocked ? 'unblock' : 'block')
                      }
                      aria-label={active.blocked ? 'Unblock user' : 'Block user'}
                      className="min-h-[38px] px-2.5 rounded-lg border border-[#E9DCC5] text-xs text-[#77746F] hover:text-[#A9563F]"
                    >
                      <Ban className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModerate('report')}
                      aria-label="Report conversation"
                      className="min-h-[38px] px-2.5 rounded-lg border border-[#E9DCC5] text-xs text-[#77746F] hover:text-[#A9563F]"
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {videoNotice && (
                  <div className="px-4 py-2.5 bg-[#81917A]/15 border-b border-[#81917A]/30 text-xs text-[#292A28]">
                    Private video session links are generated strictly for confirmed booking participants 15 minutes before start time.
                  </div>
                )}

                {active.reported && (
                  <div className="px-4 py-2 bg-[#C58B46]/15 text-xs text-[#292A28]">
                    Conversation flagged for trust & safety review.
                  </div>
                )}

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {active.messages.map((msg) => {
                    const isMine = msg.senderId === user.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isMine ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                            isMine
                              ? 'bg-[#292A28] text-white'
                              : 'bg-white border border-[#E9DCC5] text-[#292A28]'
                          }`}
                        >
                          <p>{msg.text}</p>
                          {msg.attachmentName && (
                            <div
                              className={`mt-2 px-3 py-2 rounded-xl flex items-center gap-2 text-xs ${
                                isMine
                                  ? 'bg-white/10 text-white'
                                  : 'bg-[#FAF9F6] border border-[#E9DCC5] text-[#292A28]'
                              }`}
                            >
                              <FileText className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{msg.attachmentName}</span>
                            </div>
                          )}
                        </div>
                        <span className="text-[11px] text-[#77746F] mt-1 tabular-nums">
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          {isMine ? (msg.read ? ' · Read' : ' · Sent') : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {active.blocked ? (
                  <div className="p-4 bg-white border-t border-[#E9DCC5] text-center text-xs text-[#77746F]">
                    You have blocked this conversation. Unblock to send messages.
                  </div>
                ) : (
                  <form
                    onSubmit={handleSend}
                    className="p-3.5 bg-white border-t border-[#E9DCC5] space-y-2"
                  >
                    {attachment && (
                      <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#E9DCC5] text-xs">
                        <span>Attached: {attachment.name}</span>
                        <button
                          type="button"
                          onClick={() => setAttachment(null)}
                          className="text-[#A9563F] font-semibold"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setAttachment({
                            name: 'Family_Venue_Photo.jpg',
                            type: 'image',
                          })
                        }
                        aria-label="Attach venue image"
                        className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] flex items-center justify-center text-[#77746F] hover:text-[#292A28]"
                      >
                        <ImageIcon className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachment({
                            name: 'Preparation_Notes.pdf',
                            type: 'pdf',
                          })
                        }
                        aria-label="Attach PDF"
                        className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] flex items-center justify-center text-[#77746F] hover:text-[#292A28]"
                      >
                        <FileText className="w-4 h-4" />
                      </button>
                      <input
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder="Write a respectful message..."
                        className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm focus:bg-white"
                      />
                      <button
                        type="submit"
                        aria-label="Send message"
                        className="min-h-[44px] px-4 rounded-xl bg-[#A9563F] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#934833]"
                      >
                        <Send className="w-4 h-4" />
                        <span className="hidden sm:inline">Send</span>
                      </button>
                    </div>
                  </form>
                )}
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-6 text-sm text-[#77746F]">
                Select a conversation to view messages.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
