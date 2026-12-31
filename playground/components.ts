// Every component of the library. One with a path has its own page.
export interface Component {
  name: string;
  about: string;
  path?: string;
}

export const categories: { name: string; components: Component[] }[] = [
  {
    name: 'Date and time',
    components: [
      { name: 'Date Input', about: 'A date, such as a date of birth.', path: 'date-input' },
      {
        name: 'Date Time Input',
        about: 'A date with a time, such as a meeting.',
        path: 'date-time-input',
      },
      { name: 'Time Input', about: 'A time of day, typed.', path: 'time-input' },
      { name: 'Time Select', about: 'A time of day, chosen from a list.', path: 'time-select' },
      {
        name: 'Date Range Input',
        about: 'A period with a start and an end.',
        path: 'date-range-input',
      },
      {
        name: 'Time Range',
        about: 'A period within a day, such as working hours.',
        path: 'time-range',
      },
      { name: 'Schedule', about: 'Meetings and bookings by day and week.', path: 'schedule' },
    ],
  },
  {
    name: 'Search and choose',
    components: [
      {
        name: 'Lookup',
        about: 'A select with search, loaded from a list or from the database.',
        path: 'lookup',
      },
      { name: 'Tag Input', about: 'Several records or words, shown as tags.', path: 'tag-input' },
    ],
  },
  {
    name: 'Data entry',
    components: [
      {
        name: 'Masked Input',
        about: 'Text with a fixed shape, such as a phone number.',
        path: 'masked-input',
      },
      { name: 'Number Input', about: 'An exact decimal number.', path: 'number-input' },
      { name: 'Attachment Input', about: 'One or more files.', path: 'attachment-input' },
      {
        name: 'Signature Input',
        about: 'A signature drawn on the screen.',
        path: 'signature-input',
      },
    ],
  },
  {
    name: 'Lists and messages',
    components: [
      { name: 'Data Table', about: 'Records in columns, page by page.', path: 'data-table' },
      { name: 'Toast', about: 'Short messages over the screen.', path: 'toast' },
    ],
  },
];
