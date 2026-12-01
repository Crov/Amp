const { removeStored } = require('../middleware/upload');

exports.removeFilesOnDelete = (fields) => (schema) => {
    schema.post('deleteOne', { document: true, query: false }, function () {
        fields.forEach(field => removeStored(this[field]));
    });
};


exports.paginate = (schema) => {
    schema.statics.paginate = async function (query, options = {}) {
        const { filter = {}, search = [], sort = { createdAt: -1 }, populate, perPage = 12 } = options;

        const q = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '';
        const page = Math.max(1, parseInt(query.page, 10) || 1);

        const pattern = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        const conditions = q ? { $and: [filter, { $or: search.map(field => ({ [field]: pattern })) }] } : filter;

        const total = await this.countDocuments(conditions);
        const pages = Math.max(1, Math.ceil(total / perPage));
        const current = Math.min(page, pages);

        let find = this.find(conditions).sort(sort).skip((current - 1) * perPage).limit(perPage);
        if (populate) find = find.populate(populate);

        return { items: await find, q, pagination: { page: current, pages, total, perPage } };
    };
};
