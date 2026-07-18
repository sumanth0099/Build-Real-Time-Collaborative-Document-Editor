import React from 'react';
import type { CollabUser } from '../../hooks/useCollaboration';

interface UserListProps {
  users: CollabUser[];
  typingUsers: CollabUser[];
}

const getInitials = (name: string): string => {
  const parts = name.trim().split(' ');
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
};

export const UserList: React.FC<UserListProps> = ({ users, typingUsers }) => {
  return (
    <>
      {/* Active Users Section */}
      <section className="sidebar-section" aria-label="Active users">
        <h2 className="sidebar-title">
          <span>Active Users</span>
          <span className="sidebar-title-count" aria-label={`${users.length} users online`}>
            {users.length}
          </span>
        </h2>

        {users.length === 0 ? (
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontStyle: 'italic' }}>
            No active users
          </p>
        ) : (
          <ul className="user-list" role="list" aria-label="List of active collaborators">
            {users.map((user) => (
              <li key={user.clientId} className="user-list-item">
                <div
                  className={`user-avatar${user.isSelf ? ' user-avatar-self' : ''}`}
                  style={{ backgroundColor: user.color }}
                  aria-hidden="true"
                  title={user.isSelf ? `${user.name} (You)` : user.name}
                >
                  {getInitials(user.name)}
                </div>
                <div className="user-info">
                  <div className={`user-name${user.isSelf ? ' user-name-self' : ''}`}>
                    {user.name}
                    {user.isSelf && (
                      <span className="user-you-badge" aria-label="This is you">
                        (you)
                      </span>
                    )}
                  </div>
                  {user.isTyping && !user.isSelf && (
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-primary)', fontStyle: 'italic' }}>
                      typing...
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Typing Indicators Section */}
      <section className="typing-section" aria-label="Typing indicators" aria-live="polite">
        <h2 className="sidebar-title">
          <span>Activity</span>
        </h2>

        {typingUsers.length === 0 ? (
          <p className="typing-empty">No one is typing</p>
        ) : (
          <div>
            {typingUsers.map((user) => (
              <div key={user.clientId} className="typing-indicator">
                <div className="typing-dots" aria-hidden="true">
                  <span className="typing-dot" style={{ background: user.color }} />
                  <span className="typing-dot" style={{ background: user.color }} />
                  <span className="typing-dot" style={{ background: user.color }} />
                </div>
                <span className="typing-text">
                  <strong style={{ color: user.color }}>{user.name}</strong> is typing…
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
};
