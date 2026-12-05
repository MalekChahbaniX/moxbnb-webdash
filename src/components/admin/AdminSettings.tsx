'use client';

import { useEffect, useState } from 'react';
import { Globe, RefreshCw, Save, Settings, Shield, Wrench } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api } from '@/lib/api';

// Every setting on this page is applied by the API (see PlatformSettings on the backend).
interface GeneralSettings {
  siteName: string;
  contactEmail: string;
  supportPhone: string;
  whatsapp: string;
  workingHours: string;
  allowRegistrations: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
}

interface SecuritySettings {
  passwordMinLength: number;
}

const DEFAULT_GENERAL: GeneralSettings = {
  siteName: 'MoxBNB',
  contactEmail: '',
  supportPhone: '',
  whatsapp: '',
  workingHours: '',
  allowRegistrations: true,
  maintenanceMode: false,
  maintenanceMessage: '',
};

const errorText = (err: any) =>
  err?.response?.data?.message || err?.response?.data?.error || err?.message || 'Erreur inconnue';

export default function AdminSettings() {
  const [general, setGeneral] = useState<GeneralSettings>(DEFAULT_GENERAL);
  const [security, setSecurity] = useState<SecuritySettings>({ passwordMinLength: 6 });
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<'general' | 'security' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const apply = (data: any) => {
    if (data?.general) setGeneral({ ...DEFAULT_GENERAL, ...data.general });
    if (data?.security) setSecurity({ passwordMinLength: Number(data.security.passwordMinLength) || 6 });
    setUpdatedAt(data?.updatedAt || null);
  };

  const fetchSettings = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/admin/settings');
      apply(response.data?.data);
    } catch (err: any) {
      setError(`Impossible de charger les paramètres : ${errorText(err)}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const save = async (category: 'general' | 'security') => {
    setSaving(category);
    setError(null);
    setSuccess(null);
    try {
      const body = category === 'general' ? general : security;
      const response = await api.put(`/admin/settings/${category}`, body);
      apply(response.data?.data);
      setSuccess(category === 'general' ? 'Paramètres généraux enregistrés.' : 'Paramètres de sécurité enregistrés.');
    } catch (err: any) {
      setError(`Enregistrement impossible : ${errorText(err)}`);
    } finally {
      setSaving(null);
    }
  };

  const setG = <K extends keyof GeneralSettings>(key: K, value: GeneralSettings[K]) =>
    setGeneral((prev) => ({ ...prev, [key]: value }));

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <RefreshCw className="mr-2 h-5 w-5 animate-spin" /> Chargement des paramètres…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Settings className="h-6 w-6" /> Paramètres de la plateforme
          </h1>
          <p className="text-sm text-muted-foreground">
            Ces réglages s&apos;appliquent immédiatement à l&apos;application mobile et au site.
            {updatedAt && ` Dernière modification : ${new Date(updatedAt).toLocaleString('fr-FR')}.`}
          </p>
        </div>
        <Button variant="outline" onClick={fetchSettings}>
          <RefreshCw className="mr-2 h-4 w-4" /> Recharger
        </Button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700">{error}</div>}
      {success && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-green-700">{success}</div>}

      {general.maintenanceMode && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800">
          <Wrench className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Le mode maintenance est actif : les utilisateurs peuvent consulter les offres mais ne peuvent ni réserver,
            ni s&apos;inscrire, ni modifier leurs données. Les administrateurs ne sont pas bloqués.
          </span>
        </div>
      )}

      <Tabs defaultValue="general" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="general">Général</TabsTrigger>
          <TabsTrigger value="security">Sécurité</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" /> Général et contact
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium">Nom de la plateforme</label>
                  <Input value={general.siteName} onChange={(e) => setG('siteName', e.target.value)} />
                </div>
                <div>
                  <label className="text-sm font-medium">Email du support</label>
                  <Input type="email" value={general.contactEmail} onChange={(e) => setG('contactEmail', e.target.value)} />
                </div>
                <div>
                  <label className="text-sm font-medium">Téléphone du support</label>
                  <Input value={general.supportPhone} onChange={(e) => setG('supportPhone', e.target.value)} />
                </div>
                <div>
                  <label className="text-sm font-medium">WhatsApp</label>
                  <Input value={general.whatsapp} onChange={(e) => setG('whatsapp', e.target.value)} />
                </div>
                <div>
                  <label className="text-sm font-medium">Horaires du support</label>
                  <Input
                    value={general.workingHours}
                    placeholder="24/7"
                    onChange={(e) => setG('workingHours', e.target.value)}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Ces coordonnées sont affichées dans la page « Aide et support » de l&apos;application.
              </p>

              <div className="space-y-4 border-t pt-6">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <label className="text-sm font-medium">Autoriser les inscriptions</label>
                    <p className="text-xs text-muted-foreground">
                      Désactivé : aucun nouveau compte (email ou Google). Les comptes existants peuvent se connecter.
                    </p>
                  </div>
                  <Switch
                    checked={general.allowRegistrations}
                    onCheckedChange={(checked) => setG('allowRegistrations', checked)}
                  />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <label className="text-sm font-medium">Mode maintenance</label>
                    <p className="text-xs text-muted-foreground">
                      Consultation possible, mais réservations, inscriptions et modifications bloquées (sauf administrateurs).
                    </p>
                  </div>
                  <Switch
                    checked={general.maintenanceMode}
                    onCheckedChange={(checked) => setG('maintenanceMode', checked)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Message de maintenance</label>
                  <textarea
                    className="mt-1 w-full rounded-md border p-2"
                    rows={2}
                    maxLength={500}
                    placeholder="La plateforme est en maintenance. Merci de réessayer plus tard."
                    value={general.maintenanceMessage}
                    onChange={(e) => setG('maintenanceMessage', e.target.value)}
                  />
                </div>
              </div>

              <Button onClick={() => save('general')} disabled={saving !== null}>
                <Save className="mr-2 h-4 w-4" />
                {saving === 'general' ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" /> Sécurité
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="max-w-xs">
                <label className="text-sm font-medium">Longueur minimale du mot de passe</label>
                <Input
                  type="number"
                  min={6}
                  max={32}
                  value={security.passwordMinLength}
                  onChange={(e) => setSecurity({ passwordMinLength: Number(e.target.value) })}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Entre 6 et 32. S&apos;applique aux inscriptions, changements et réinitialisations de mot de passe ;
                  les mots de passe existants restent valables.
                </p>
              </div>

              <Button onClick={() => save('security')} disabled={saving !== null}>
                <Save className="mr-2 h-4 w-4" />
                {saving === 'security' ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
