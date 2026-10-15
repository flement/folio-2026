import { config, fields, collection, singleton } from '@keystatic/core'

export default config({
  storage: {
    kind: 'local',
  },
  singletons: {
    settings: singleton({
      label: 'Settings',
      schema: {
        title: fields.text({ label: 'Title' }),
        name: fields.text({ label: 'Name' }),
        fullName: fields.text({ label: 'Full Name' }),
      },
    }),
  },
  collections: {
    projects: collection({
      label: 'Projects',
      slugField: 'title',
      path: 'src/content/projects/*',
      format: { data: 'yaml' },
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        description: fields.text({ label: 'Description' }),
        medias: fields.array(fields.file({ label: 'Medias', directory: 'src/assets' })),
        enterprise: fields.select({
          label: 'Enterprise',
          options: [
            { label: 'AKQA', value: 'AKQA' },
            { label: '9p', value: '9p' },
            { label: 'Freelance', value: 'Freelance' },
            { label: 'Gobelins', value: 'Gobelins' },
          ],
          defaultValue: 'Freelance',
        }),
        startDate: fields.date({ label: 'Start Date' }),
        endDate: fields.date({ label: 'End Date' }),
        type: fields.select({
          label: 'Type',
          options: [
            { label: 'Web', value: 'Web' },
            { label: 'Installation', value: 'Installation' },
            { label: 'Game', value: 'Game' },
            { label: 'Tool', value: 'Tool' },
          ],
          defaultValue: 'Web',
        }),
      },
    }),
  },
})
