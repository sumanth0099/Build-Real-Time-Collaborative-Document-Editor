import React from 'react';
import { useCollaboration } from './hooks/useCollaboration';
import { DocumentEditor } from './components/Editor/DocumentEditor';
import { UserList } from './components/UserList/UserList';
import { Layout } from './components/Layout/Layout';
import './styles/main.css';
import './styles/editor.css';

const ROOM_NAME = 'collab-document-v1';

const App: React.FC = () => {
  const {
    doc,
    provider,
    connected,
    users,
    typingUsers,
    localUser,
    setTyping,
  } = useCollaboration(ROOM_NAME);

  return (
    <>
      {/* Skip-to-main link for keyboard/screen reader users */}
      <a
        href="#main-content"
        className="visually-hidden"
        style={{
          position: 'absolute',
          top: '8px',
          left: '8px',
          zIndex: 9999,
          background: 'var(--accent-primary)',
          color: 'white',
          padding: '8px 16px',
          borderRadius: '8px',
          textDecoration: 'none',
          fontWeight: 600,
        }}
        onFocus={(e) => { e.currentTarget.style.clip = 'auto'; e.currentTarget.style.width = 'auto'; e.currentTarget.style.height = 'auto'; }}
        onBlur={(e) => { e.currentTarget.style.clip = 'rect(0,0,0,0)'; e.currentTarget.style.width = '1px'; e.currentTarget.style.height = '1px'; }}
      >
        Skip to main content
      </a>

      <Layout
        connected={connected}
        users={users}
        sidebar={
          <UserList users={users} typingUsers={typingUsers} />
        }
      >
        <DocumentEditor
          doc={doc}
          provider={provider}
          localUser={localUser}
          onTyping={setTyping}
        />
      </Layout>
    </>
  );
};

export default App;
