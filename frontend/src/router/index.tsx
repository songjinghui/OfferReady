import { createBrowserRouter, Navigate } from "react-router-dom";
import Layout from "./Layout";
import InterviewPage from "../pages/interview";
import ResumePage from "../pages/resume";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/resume" replace /> },
      { path: "resume", element: <ResumePage /> },
      { path: "interview", element: <InterviewPage /> },
      { path: "*", element: <Navigate to="/resume" replace /> },
    ],
  },
]);
