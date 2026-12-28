import { Link } from "react-router-dom";
import { Home } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center text-center p-6">
      <h1 className="text-7xl font-bold text-blue-500">
        404
      </h1>

      <h2 className="text-xl font-bold mt-5">
        Page Not Found
      </h2>

      <p className="muted-text text-sm mt-2">
        The page you requested could not be found.
      </p>

      <Link
        to="/dashboard"
        className="primary-button mt-6 flex items-center gap-2"
      >
        <Home size={16} />
        Return to Dashboard
      </Link>
    </div>
  );
}