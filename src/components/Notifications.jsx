import React from 'react';
import { useOS } from '../context/OSContext';
import Icon from './Icon';

// Short messages, bottom right. Click to dismiss.
const Notifications = () => {
  const { notifications, dismissNotification } = useOS();
  return (
    <div className="toasts" aria-live="polite" aria-relevant="additions">
      {notifications.map(n => (
        <button type="button" key={n.id} className="toast" onClick={() => dismissNotification(n.id)}
          aria-label={`${n.message} Dismiss.`} title="Dismiss">
          <span className="toast-text">{n.message}</span>
          <Icon name="close" size={16} className="toast-x" />
        </button>
      ))}
    </div>
  );
};

export default Notifications;
