import React from 'react';
import { createRoot } from 'react-dom/client';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { BrowserRouter, Routes, Route } from 'react-router-dom';

import './index.scss';
import App from './app';
import { Provider } from './context';
import { appConfig } from './shared/config/appConfig';
import { installMockBackend } from './features/crash/services/mockBackend';

// Must run before <Provider> mounts: it seeds the demo wallet the provider reads on init.
if (appConfig.features.mockBackend) installMockBackend();

createRoot(document.getElementById("root") as HTMLElement).render(
	<BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
		<Routes>
			<Route path="*" element={
				<Provider>
					<App />
					<ToastContainer position="top-center" theme="dark" />
				</Provider>
			} />
		</Routes>
	</BrowserRouter>
);
