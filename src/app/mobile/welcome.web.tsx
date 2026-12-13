import { WEB_APP_URL } from '@/constants/web-app';

export default function WelcomeScreen() {
  return (
    <iframe
      src={WEB_APP_URL}
      title="The Mechanic"
      style={{ width: '100%', height: '100%', border: 0 }}
    />
  );
}
