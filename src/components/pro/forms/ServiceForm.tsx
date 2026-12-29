'use client';

import { useState, useEffect } from 'react';
import Head from 'next/head';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Save, Trash2, Upload, MapPin, Clock, DollarSign, Tag } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import LocationPicker from '@/components/moxbnb/LocationPicker';
import { api } from '@/lib/api';

const serviceCategories = [
  { value: 'photography', label: 'Photographie' },
  { value: 'cleaning', label: 'Nettoyage' },
  { value: 'catering', label: 'Traiteur' },
  { value: 'transport', label: 'Transport' },
  { value: 'beauty', label: 'Beauté' },
  { value: 'sport', label: 'Sport' },
  { value: 'wellness', label: 'Bien-être' },
  { value: 'cooking', label: 'Cuisine' },
  { value: 'adventure', label: 'Aventure' },
  { value: 'workshop', label: 'Atelier' },
];

/** Strips empty optional fields: the API refuses "" for them (Joi), which made creation fail silently. */
export function withoutEmpty<T extends Record<string, any>>(body: T): Partial<T> {
  return Object.fromEntries(Object.entries(body).filter(([, v]) => v !== '' && v !== null && v !== undefined)) as Partial<T>;
}

/** Readable message of an API error, with the validation details when there are some. */
export function apiErrorText(error: any, fallback: string) {
  const d = error?.response?.data;
  return [d?.error && d.error !== 'Validation failed' ? d.error : '', d?.details].filter(Boolean).join(' : ') || d?.error || error?.message || fallback;
}

/** Creation and edition form of a service (editId set = edition). */
export function ServiceForm({ editId }: { editId?: string }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [loadingOffer, setLoadingOffer] = useState(!!editId);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: '',
    price: '',
    duration: '',
    maxGuests: '',
    location: '',
    city: '',
    country: '',
    coordinates: { lat: 36.8065, lng: 10.1815 },
    images: [] as string[],
    requirements: '',
    included: '',
    notIncluded: '',
    instantBook: false,
    status: 'active'
  });

  // Edition: load the service and fill the form.
  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    api
      .get(`/services/${editId}`)
      .then(({ data }) => {
        if (cancelled) return;
        const sv = data?.data?.service || data?.data || {};
        const str = (v: unknown) => (v === undefined || v === null ? '' : String(v));
        setFormData((prev) => ({
          ...prev,
          title: str(sv.title),
          description: str(sv.description),
          category: str(sv.category || sv.type),
          price: str(sv.price),
          duration: str(sv.duration),
          maxGuests: str(sv.maxGuests),
          location: str(sv.location || sv.address),
          city: str(sv.city),
          country: str(sv.country),
          coordinates: sv.coordinates?.lat ? sv.coordinates : sv.latitude ? { lat: sv.latitude, lng: sv.longitude } : prev.coordinates,
          images: Array.isArray(sv.images) ? sv.images.map((i: any) => (typeof i === 'string' ? i : i?.url)).filter(Boolean) : [],
          requirements: Array.isArray(sv.requirements) ? sv.requirements.join(', ') : str(sv.requirements),
          included: Array.isArray(sv.included) ? sv.included.join(', ') : str(sv.included),
          notIncluded: Array.isArray(sv.notIncluded) ? sv.notIncluded.join(', ') : str(sv.notIncluded),
          instantBook: !!sv.instantBook,
          status: str(sv.status) || prev.status,
        }));
      })
      .catch((error) => !cancelled && setFormError(apiErrorText(error, 'Service introuvable.')))
      .finally(() => !cancelled && setLoadingOffer(false));
    return () => {
      cancelled = true;
    };
  }, [editId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const body = withoutEmpty({ ...formData, price: formData.price === '' ? '' : Number(formData.price) });
      const response = editId ? await api.put(`/services/${editId}`, body) : await api.post('/services', body);
      if (response.data?.success) {
        router.push('/provider/services');
      } else {
        setFormError(response.data?.error || 'Enregistrement impossible.');
      }
    } catch (error: any) {
      setFormError(apiErrorText(error, 'Enregistrement impossible.'));
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    if (files.length === 0) return;
    
    try {
      const formData = new FormData();
      files.forEach((file) => {
        formData.append('images', file);
      });
      
      const response = await api.post('/upload/multiple', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      
      if (response.data.success) {
        const uploadedImages = response.data.data.map((file: any) => file.url);
        setFormData(prev => ({
          ...prev,
          images: [...prev.images, ...uploadedImages] as string[]
        }));
        console.log('Images uploaded successfully:', uploadedImages);
      } else {
        console.error('Error uploading images:', response.data.error);
      }
    } catch (error: any) {
      console.error('Error uploading images:', error);
    }
  };

  return (
    <>
      <Head>
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css"
          integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMYD+OMUp+VR0cq/IQ=="
          crossOrigin="anonymous"
        />
      </Head>
      <div className="mx-auto max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center mb-4">
          <Link href="/provider/services">
            <Button variant="outline" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Retour
            </Button>
          </Link>
          <h1 className="ml-4 text-3xl font-extrabold">{editId ? 'Modifier le service' : 'Ajouter un service'}</h1>
        </div>
        <p className="text-muted-foreground">{editId ? 'Les changements sont visibles dès l’enregistrement.' : 'Créez une nouvelle offre de service'}</p>
      </div>

      <form onSubmit={handleSubmit} className="max-w-4xl mx-auto space-y-8">
        {/* Basic Information */}
        <Card>
          <CardHeader>
            <CardTitle>Informations de Base</CardTitle>
            <CardDescription>Détails principaux de votre service</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="title">Titre du service</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  placeholder="Ex: Séance Photo Professionnelle"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category">Catégorie</Label>
                <Select value={formData.category} onValueChange={(value) => setFormData({...formData, category: value})}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner la catégorie" />
                  </SelectTrigger>
                  <SelectContent>
                    {serviceCategories.map((cat) => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({...formData, description: e.target.value})}
                placeholder="Décrivez votre service en détail..."
                rows={4}
                required
              />
            </div>
          </CardContent>
        </Card>

        {/* Service Details */}
        <Card>
          <CardHeader>
            <CardTitle>
              <Tag className="mr-2 h-5 w-5" />
              Détails du Service
            </CardTitle>
            <CardDescription>Prix, durée et capacités</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label htmlFor="price">
                  <DollarSign className="mr-1 h-4 w-4" />
                  Prix (TND)
                </Label>
                <Input
                  id="price"
                  type="number"
                  value={formData.price}
                  onChange={(e) => setFormData({...formData, price: e.target.value})}
                  placeholder="150"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="duration">
                  <Clock className="mr-1 h-4 w-4" />
                  Durée
                </Label>
                <Input
                  id="duration"
                  value={formData.duration}
                  onChange={(e) => setFormData({...formData, duration: e.target.value})}
                  placeholder="2 heures"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="maxGuests">Nombre maximum de clients</Label>
                <Input
                  id="maxGuests"
                  type="number"
                  value={formData.maxGuests}
                  onChange={(e) => setFormData({...formData, maxGuests: e.target.value})}
                  placeholder="10"
                  required
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Location */}
        <Card>
          <CardHeader>
            <CardTitle>
              <MapPin className="mr-2 h-5 w-5" />
              Localisation sur la Carte
            </CardTitle>
            <CardDescription>Sélectionnez la localisation exacte de votre service</CardDescription>
          </CardHeader>
          <CardContent>
            <LocationPicker
              onLocationSelect={(locationData) => {
                setFormData({
                  ...formData,
                  location: locationData.address,
                  city: locationData.city,
                  country: locationData.country,
                  coordinates: locationData.coordinates
                });
              }}
              initialLocation={{
                address: formData.location,
                city: formData.city,
                country: formData.country,
                coordinates: formData.coordinates
              }}
            />
          </CardContent>
        </Card>

        {/* What's Included */}
        <Card>
          <CardHeader>
            <CardTitle>Ce qui est Inclus</CardTitle>
            <CardDescription>Détaillez ce que les clients recevront</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="included">Services Inclus</Label>
              <Textarea
                id="included"
                value={formData.included}
                onChange={(e) => setFormData({...formData, included: e.target.value})}
                placeholder="Ex: Appareil photo professionnel, 10 photos retouchées, livraison numérique..."
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notIncluded">Non Inclus</Label>
              <Textarea
                id="notIncluded"
                value={formData.notIncluded}
                onChange={(e) => setFormData({...formData, notIncluded: e.target.value})}
                placeholder="Ex: Déplacement, vêtements, maquillage..."
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        {/* Requirements */}
        <Card>
          <CardHeader>
            <CardTitle>Prérequis</CardTitle>
            <CardDescription>Conditions pour les clients</CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea
              value={formData.requirements}
              onChange={(e) => setFormData({...formData, requirements: e.target.value})}
              placeholder="Ex: Âge minimum 18 ans, pièce d'identité requise..."
              rows={3}
            />
          </CardContent>
        </Card>

        {/* Images */}
        <Card>
          <CardHeader>
            <CardTitle>
              <Upload className="mr-2 h-5 w-5" />
              Photos
            </CardTitle>
            <CardDescription>Ajoutez des photos de votre service</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
                id="image-upload"
              />
              <label htmlFor="image-upload" className="cursor-pointer">
                <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <p className="text-lg font-medium text-gray-600">
                  Cliquez pour télécharger des images
                </p>
                <p className="text-sm text-gray-500">
                  PNG, JPG jusqu'à 10MB chaque
                </p>
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex justify-end space-x-4">
          <Link href="/provider/services">
            <Button variant="outline">
              Annuler
            </Button>
          </Link>
          <Button type="submit" disabled={saving || loadingOffer} className="bg-ink text-white hover:bg-ink/85">
            <Save className="mr-2 h-4 w-4" />
            {saving ? 'Enregistrement…' : editId ? 'Enregistrer' : 'Créer le service'}
          </Button>
        </div>
        {formError && (
          <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800">
            {formError}
          </p>
        )}
      </form>
      </div>
    </>
  );
}
