import { Analytics } from '@vercel/analytics/react';
import InteractivePortfolio from './InteractivePortfolio';

function App() {
  return (
    <div className="App">
      <InteractivePortfolio />
      <Analytics />
    </div>
  );
}

export default App;