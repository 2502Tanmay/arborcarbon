import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import TreeRegistration from './pages/TreeRegistration';
import TreeInventory from './pages/TreeInventory';
import TreeDetails from './pages/TreeDetails';
import GisMap from './pages/GisMap';
import CarbonAnalytics from './pages/CarbonAnalytics';
import EnvironmentalImpact from './pages/EnvironmentalImpact';
import CarbonFootprint from './pages/CarbonFootprint';
import Recommendations from './pages/Recommendations';
import Reports from './pages/Reports';
import Users from './pages/Users';
import Organizations from './pages/Organizations';
import Settings from './pages/Settings';
import AiIdentification from './pages/AiIdentification';
import TreeAssessment from './pages/TreeAssessment';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/projects" element={<ProtectedRoute><Projects /></ProtectedRoute>} />
        <Route path="/trees/new" element={<ProtectedRoute allowedRoles={['ADMIN', 'ORG_MANAGER', 'SURVEYOR']}><TreeRegistration /></ProtectedRoute>} />
        <Route path="/trees/edit/:id" element={<ProtectedRoute allowedRoles={['ADMIN', 'ORG_MANAGER', 'SURVEYOR']}><TreeRegistration /></ProtectedRoute>} />
        <Route path="/inventory" element={<ProtectedRoute><TreeInventory /></ProtectedRoute>} />
        <Route path="/tree/:id" element={<ProtectedRoute><TreeDetails /></ProtectedRoute>} />
        <Route path="/map" element={<ProtectedRoute><GisMap /></ProtectedRoute>} />
        <Route path="/carbon" element={<ProtectedRoute><CarbonAnalytics /></ProtectedRoute>} />
        <Route path="/impact" element={<ProtectedRoute><EnvironmentalImpact /></ProtectedRoute>} />
        <Route path="/footprint" element={<ProtectedRoute><CarbonFootprint /></ProtectedRoute>} />
        <Route path="/recommendations" element={<ProtectedRoute><Recommendations /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
        <Route path="/users" element={<ProtectedRoute allowedRoles={['ADMIN', 'ORG_MANAGER']}><Users /></ProtectedRoute>} />
        <Route path="/orgs" element={<ProtectedRoute allowedRoles={['ADMIN', 'ORG_MANAGER']}><Organizations /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
        <Route path="/ai" element={<ProtectedRoute allowedRoles={['ADMIN', 'ORG_MANAGER', 'SURVEYOR']}><AiIdentification /></ProtectedRoute>} />
        <Route path="/assess" element={<ProtectedRoute allowedRoles={['ADMIN', 'ORG_MANAGER', 'SURVEYOR']}><TreeAssessment /></ProtectedRoute>} />
        <Route path="/assess/:id" element={<ProtectedRoute allowedRoles={['ADMIN', 'ORG_MANAGER', 'SURVEYOR']}><TreeAssessment /></ProtectedRoute>} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
