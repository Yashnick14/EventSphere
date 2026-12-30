import Feedback from "./components/Feedback";
import { BrowserRouter } from "react-router-dom";
import AppRoutes from "./routes/AppRoutes";

function App() {
  return (
    <BrowserRouter>
      <Feedback />
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
