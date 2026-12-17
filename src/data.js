import defaults from './content/defaults.json';
import { Stethoscope, FileCheck2, GraduationCap, Headphones, Building2, Laptop, WalletCards, BookOpen, UserRound, Store } from 'lucide-react';

export const serviceIcons = { Stethoscope, FileCheck2, GraduationCap, Headphones, Building2, Laptop, WalletCards, BookOpen };
export const categoryIcons = { 'Cidadão': UserRound, Empresas: Store };
export const services = defaults.services.map((service) => ({ ...service, icon: serviceIcons[service.iconName] || Building2 }));
export const categories = defaults.categories.map((category) => ({ ...category, icon: categoryIcons[category.name] || Building2, count: services.filter((service) => service.categories.includes(category.name)).length }));

export const audiences = categories;
