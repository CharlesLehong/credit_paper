import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'dateFormat', standalone: true })
export class DateFormatPipe implements PipeTransform {
  transform(value: string | null, format: 'short' | 'long' = 'short'): string {
    if (!value) return '-';
    const date = new Date(value);
    if (isNaN(date.getTime())) return value;

    if (format === 'long') {
      return date.toLocaleString('en-ZA', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      });
    }
    return date.toLocaleDateString('en-ZA', {
      day: '2-digit', month: 'short', year: 'numeric',
    });
  }
}
