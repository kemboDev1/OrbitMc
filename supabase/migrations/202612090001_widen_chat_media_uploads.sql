-- Allow chat images, audio and video to use the public uploads bucket.
update storage.buckets
set public = true,
    file_size_limit = 26214400,
    allowed_mime_types = array[
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'audio/webm',
      'audio/mp4',
      'audio/ogg',
      'audio/mpeg',
      'audio/wav',
      'audio/aac',
      'video/mp4',
      'video/webm',
      'video/quicktime',
      'video/x-m4v'
    ]
where id = 'uploads';
