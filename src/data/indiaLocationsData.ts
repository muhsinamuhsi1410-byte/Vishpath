import type { IndiaStateOption } from '../types';

/**
 * Complete directory of all 28 Indian States and 8 Union Territories (36 total)
 * with representative districts, cities, and public city-centre reference coordinates.
 */
export const INDIA_STATES_AND_UTS: IndiaStateOption[] = [
  {
    code: 'AP',
    name: 'Andhra Pradesh',
    type: 'State',
    districts: [
      {
        name: 'Visakhapatnam',
        cities: [{ name: 'Visakhapatnam', coordinates: { lat: 17.6868, lng: 83.2185 } }],
      },
      {
        name: 'NTR',
        cities: [{ name: 'Vijayawada', coordinates: { lat: 16.5062, lng: 80.648 } }],
      },
      {
        name: 'Tirupati',
        cities: [{ name: 'Tirupati', coordinates: { lat: 13.6288, lng: 79.4192 } }],
      },
    ],
  },
  {
    code: 'AR',
    name: 'Arunachal Pradesh',
    type: 'State',
    districts: [
      {
        name: 'Papum Pare',
        cities: [{ name: 'Itanagar', coordinates: { lat: 27.0844, lng: 93.6053 } }],
      },
      {
        name: 'East Siang',
        cities: [{ name: 'Pasighat', coordinates: { lat: 28.066, lng: 95.3263 } }],
      },
    ],
  },
  {
    code: 'AS',
    name: 'Assam',
    type: 'State',
    districts: [
      {
        name: 'Kamrup Metropolitan',
        cities: [{ name: 'Guwahati', coordinates: { lat: 26.1445, lng: 91.7362 } }],
      },
      {
        name: 'Dibrugarh',
        cities: [{ name: 'Dibrugarh', coordinates: { lat: 27.4728, lng: 94.912 } }],
      },
      {
        name: 'Cachar',
        cities: [{ name: 'Silchar', coordinates: { lat: 24.8333, lng: 92.7789 } }],
      },
    ],
  },
  {
    code: 'BR',
    name: 'Bihar',
    type: 'State',
    districts: [
      {
        name: 'Patna',
        cities: [{ name: 'Patna', coordinates: { lat: 25.5941, lng: 85.1376 } }],
      },
      {
        name: 'Gaya',
        cities: [{ name: 'Gaya', coordinates: { lat: 24.7914, lng: 85.0002 } }],
      },
      {
        name: 'Muzaffarpur',
        cities: [{ name: 'Muzaffarpur', coordinates: { lat: 26.1197, lng: 85.391 } }],
      },
    ],
  },
  {
    code: 'CG',
    name: 'Chhattisgarh',
    type: 'State',
    districts: [
      {
        name: 'Raipur',
        cities: [{ name: 'Raipur', coordinates: { lat: 21.2514, lng: 81.6296 } }],
      },
      {
        name: 'Bilaspur',
        cities: [{ name: 'Bilaspur', coordinates: { lat: 22.0797, lng: 82.1409 } }],
      },
      {
        name: 'Bastar',
        cities: [{ name: 'Jagdalpur', coordinates: { lat: 19.0748, lng: 82.0085 } }],
      },
    ],
  },
  {
    code: 'GA',
    name: 'Goa',
    type: 'State',
    districts: [
      {
        name: 'North Goa',
        cities: [{ name: 'Panaji', coordinates: { lat: 15.4909, lng: 73.8278 } }],
      },
      {
        name: 'South Goa',
        cities: [{ name: 'Margao', coordinates: { lat: 15.2832, lng: 73.9862 } }],
      },
    ],
  },
  {
    code: 'GJ',
    name: 'Gujarat',
    type: 'State',
    districts: [
      {
        name: 'Ahmedabad',
        cities: [{ name: 'Ahmedabad', coordinates: { lat: 23.0225, lng: 72.5714 } }],
      },
      {
        name: 'Surat',
        cities: [{ name: 'Surat', coordinates: { lat: 21.1702, lng: 72.8311 } }],
      },
      {
        name: 'Vadodara',
        cities: [{ name: 'Vadodara', coordinates: { lat: 22.3072, lng: 73.1812 } }],
      },
      {
        name: 'Rajkot',
        cities: [{ name: 'Rajkot', coordinates: { lat: 22.3039, lng: 70.8022 } }],
      },
    ],
  },
  {
    code: 'HR',
    name: 'Haryana',
    type: 'State',
    districts: [
      {
        name: 'Gurugram',
        cities: [{ name: 'Gurugram', coordinates: { lat: 28.4595, lng: 77.0266 } }],
      },
      {
        name: 'Rohtak',
        cities: [{ name: 'Rohtak', coordinates: { lat: 28.8955, lng: 76.6066 } }],
      },
      {
        name: 'Ambala',
        cities: [{ name: 'Ambala', coordinates: { lat: 30.3782, lng: 76.7767 } }],
      },
    ],
  },
  {
    code: 'HP',
    name: 'Himachal Pradesh',
    type: 'State',
    districts: [
      {
        name: 'Shimla',
        cities: [{ name: 'Shimla', coordinates: { lat: 31.1048, lng: 77.1734 } }],
      },
      {
        name: 'Kangra',
        cities: [{ name: 'Dharamshala', coordinates: { lat: 32.219, lng: 76.3234 } }],
      },
    ],
  },
  {
    code: 'JH',
    name: 'Jharkhand',
    type: 'State',
    districts: [
      {
        name: 'Ranchi',
        cities: [{ name: 'Ranchi', coordinates: { lat: 23.3441, lng: 85.3096 } }],
      },
      {
        name: 'East Singhbhum',
        cities: [{ name: 'Jamshedpur', coordinates: { lat: 22.8046, lng: 86.2029 } }],
      },
      {
        name: 'Dhanbad',
        cities: [{ name: 'Dhanbad', coordinates: { lat: 23.7957, lng: 86.4304 } }],
      },
    ],
  },
  {
    code: 'KA',
    name: 'Karnataka',
    type: 'State',
    districts: [
      {
        name: 'Bengaluru Urban',
        cities: [{ name: 'Bengaluru', coordinates: { lat: 12.9716, lng: 77.5946 } }],
      },
      {
        name: 'Mysuru',
        cities: [{ name: 'Mysuru', coordinates: { lat: 12.2958, lng: 76.6394 } }],
      },
      {
        name: 'Dakshina Kannada',
        cities: [{ name: 'Mangaluru', coordinates: { lat: 12.9141, lng: 74.856 } }],
      },
      {
        name: 'Dharwad',
        cities: [{ name: 'Hubballi', coordinates: { lat: 15.3647, lng: 75.124 } }],
      },
    ],
  },
  {
    code: 'KL',
    name: 'Kerala',
    type: 'State',
    districts: [
      {
        name: 'Thiruvananthapuram',
        cities: [
          { name: 'Thiruvananthapuram', coordinates: { lat: 8.5241, lng: 76.9366 } },
          { name: 'Neyyattinkara', coordinates: { lat: 8.4027, lng: 77.0861 } },
        ],
      },
      {
        name: 'Ernakulam',
        cities: [
          { name: 'Kochi', coordinates: { lat: 9.9312, lng: 76.2673 } },
          { name: 'Aluva', coordinates: { lat: 10.1004, lng: 76.357 } },
        ],
      },
      {
        name: 'Kozhikode',
        cities: [{ name: 'Kozhikode', coordinates: { lat: 11.2588, lng: 75.7804 } }],
      },
      {
        name: 'Thrissur',
        cities: [{ name: 'Thrissur', coordinates: { lat: 10.5276, lng: 76.2144 } }],
      },
      {
        name: 'Palakkad',
        cities: [{ name: 'Palakkad', coordinates: { lat: 10.7867, lng: 76.6548 } }],
      },
      {
        name: 'Wayanad',
        cities: [{ name: 'Kalpetta', coordinates: { lat: 11.6103, lng: 76.0828 } }],
      },
    ],
  },
  {
    code: 'MP',
    name: 'Madhya Pradesh',
    type: 'State',
    districts: [
      {
        name: 'Bhopal',
        cities: [{ name: 'Bhopal', coordinates: { lat: 23.2599, lng: 77.4126 } }],
      },
      {
        name: 'Indore',
        cities: [{ name: 'Indore', coordinates: { lat: 22.7196, lng: 75.8577 } }],
      },
      {
        name: 'Jabalpur',
        cities: [{ name: 'Jabalpur', coordinates: { lat: 23.1815, lng: 79.9864 } }],
      },
    ],
  },
  {
    code: 'MH',
    name: 'Maharashtra',
    type: 'State',
    districts: [
      {
        name: 'Mumbai Suburban',
        cities: [{ name: 'Mumbai', coordinates: { lat: 19.076, lng: 72.8777 } }],
      },
      {
        name: 'Pune',
        cities: [{ name: 'Pune', coordinates: { lat: 18.5204, lng: 73.8567 } }],
      },
      {
        name: 'Nagpur',
        cities: [{ name: 'Nagpur', coordinates: { lat: 21.1458, lng: 79.0882 } }],
      },
      {
        name: 'Nashik',
        cities: [{ name: 'Nashik', coordinates: { lat: 19.9975, lng: 73.7898 } }],
      },
    ],
  },
  {
    code: 'MN',
    name: 'Manipur',
    type: 'State',
    districts: [
      {
        name: 'Imphal West',
        cities: [{ name: 'Imphal', coordinates: { lat: 24.817, lng: 93.9368 } }],
      },
    ],
  },
  {
    code: 'ML',
    name: 'Meghalaya',
    type: 'State',
    districts: [
      {
        name: 'East Khasi Hills',
        cities: [{ name: 'Shillong', coordinates: { lat: 25.5788, lng: 91.8933 } }],
      },
    ],
  },
  {
    code: 'MZ',
    name: 'Mizoram',
    type: 'State',
    districts: [
      {
        name: 'Aizawl',
        cities: [{ name: 'Aizawl', coordinates: { lat: 23.7271, lng: 92.7176 } }],
      },
    ],
  },
  {
    code: 'NL',
    name: 'Nagaland',
    type: 'State',
    districts: [
      {
        name: 'Kohima',
        cities: [{ name: 'Kohima', coordinates: { lat: 25.6751, lng: 94.1086 } }],
      },
      {
        name: 'Dimapur',
        cities: [{ name: 'Dimapur', coordinates: { lat: 25.9091, lng: 93.7266 } }],
      },
    ],
  },
  {
    code: 'OD',
    name: 'Odisha',
    type: 'State',
    districts: [
      {
        name: 'Khordha',
        cities: [
          { name: 'Bhubaneswar', coordinates: { lat: 20.2961, lng: 85.8245 } },
          { name: 'Jatni', coordinates: { lat: 20.1614, lng: 85.7068 } },
          { name: 'Khordha', coordinates: { lat: 20.1824, lng: 85.6169 } },
        ],
      },
      {
        name: 'Cuttack',
        cities: [{ name: 'Cuttack', coordinates: { lat: 20.4625, lng: 85.883 } }],
      },
      {
        name: 'Puri',
        cities: [{ name: 'Puri', coordinates: { lat: 19.8135, lng: 85.8312 } }],
      },
      {
        name: 'Balasore',
        cities: [{ name: 'Balasore', coordinates: { lat: 21.4942, lng: 86.9317 } }],
      },
      {
        name: 'Ganjam',
        cities: [{ name: 'Berhampur', coordinates: { lat: 19.315, lng: 84.7941 } }],
      },
      {
        name: 'Sambalpur',
        cities: [{ name: 'Sambalpur', coordinates: { lat: 21.4669, lng: 83.9812 } }],
      },
    ],
  },
  {
    code: 'PB',
    name: 'Punjab',
    type: 'State',
    districts: [
      {
        name: 'Ludhiana',
        cities: [{ name: 'Ludhiana', coordinates: { lat: 30.901, lng: 75.8573 } }],
      },
      {
        name: 'Amritsar',
        cities: [{ name: 'Amritsar', coordinates: { lat: 31.634, lng: 74.8723 } }],
      },
    ],
  },
  {
    code: 'RJ',
    name: 'Rajasthan',
    type: 'State',
    districts: [
      {
        name: 'Jaipur',
        cities: [{ name: 'Jaipur', coordinates: { lat: 26.9124, lng: 75.7873 } }],
      },
      {
        name: 'Jodhpur',
        cities: [{ name: 'Jodhpur', coordinates: { lat: 26.2389, lng: 73.0243 } }],
      },
      {
        name: 'Udaipur',
        cities: [{ name: 'Udaipur', coordinates: { lat: 24.5854, lng: 73.7125 } }],
      },
    ],
  },
  {
    code: 'SK',
    name: 'Sikkim',
    type: 'State',
    districts: [
      {
        name: 'Gangtok',
        cities: [{ name: 'Gangtok', coordinates: { lat: 27.3389, lng: 88.6065 } }],
      },
    ],
  },
  {
    code: 'TN',
    name: 'Tamil Nadu',
    type: 'State',
    districts: [
      {
        name: 'Chennai',
        cities: [{ name: 'Chennai', coordinates: { lat: 13.0827, lng: 80.2707 } }],
      },
      {
        name: 'Coimbatore',
        cities: [{ name: 'Coimbatore', coordinates: { lat: 11.0168, lng: 76.9558 } }],
      },
      {
        name: 'Madurai',
        cities: [{ name: 'Madurai', coordinates: { lat: 9.9252, lng: 78.1198 } }],
      },
      {
        name: 'Tiruchirappalli',
        cities: [{ name: 'Tiruchirappalli', coordinates: { lat: 10.7905, lng: 78.7047 } }],
      },
    ],
  },
  {
    code: 'TS',
    name: 'Telangana',
    type: 'State',
    districts: [
      {
        name: 'Hyderabad',
        cities: [{ name: 'Hyderabad', coordinates: { lat: 17.385, lng: 78.4867 } }],
      },
      {
        name: 'Warangal',
        cities: [{ name: 'Warangal', coordinates: { lat: 17.9689, lng: 79.5941 } }],
      },
    ],
  },
  {
    code: 'TR',
    name: 'Tripura',
    type: 'State',
    districts: [
      {
        name: 'West Tripura',
        cities: [{ name: 'Agartala', coordinates: { lat: 23.8315, lng: 91.2868 } }],
      },
    ],
  },
  {
    code: 'UP',
    name: 'Uttar Pradesh',
    type: 'State',
    districts: [
      {
        name: 'Lucknow',
        cities: [{ name: 'Lucknow', coordinates: { lat: 26.8467, lng: 80.9462 } }],
      },
      {
        name: 'Varanasi',
        cities: [{ name: 'Varanasi', coordinates: { lat: 25.3176, lng: 82.9739 } }],
      },
      {
        name: 'Kanpur Nagar',
        cities: [{ name: 'Kanpur', coordinates: { lat: 26.4499, lng: 80.3319 } }],
      },
      {
        name: 'Prayagraj',
        cities: [{ name: 'Prayagraj', coordinates: { lat: 25.4358, lng: 81.8463 } }],
      },
    ],
  },
  {
    code: 'UK',
    name: 'Uttarakhand',
    type: 'State',
    districts: [
      {
        name: 'Dehradun',
        cities: [{ name: 'Dehradun', coordinates: { lat: 30.3165, lng: 78.0322 } }],
      },
      {
        name: 'Nainital',
        cities: [{ name: 'Haldwani', coordinates: { lat: 29.2183, lng: 79.513 } }],
      },
    ],
  },
  {
    code: 'WB',
    name: 'West Bengal',
    type: 'State',
    districts: [
      {
        name: 'Kolkata',
        cities: [{ name: 'Kolkata', coordinates: { lat: 22.5726, lng: 88.3639 } }],
      },
      {
        name: 'South 24 Parganas',
        cities: [{ name: 'Baruipur', coordinates: { lat: 22.3597, lng: 88.4318 } }],
      },
      {
        name: 'Darjeeling',
        cities: [{ name: 'Siliguri', coordinates: { lat: 26.7271, lng: 88.3953 } }],
      },
    ],
  },
  // 8 Union Territories
  {
    code: 'AN',
    name: 'Andaman and Nicobar Islands',
    type: 'Union Territory',
    districts: [
      {
        name: 'South Andaman',
        cities: [{ name: 'Sri Vijaya Puram (Port Blair)', coordinates: { lat: 11.6234, lng: 92.7265 } }],
      },
    ],
  },
  {
    code: 'CH',
    name: 'Chandigarh',
    type: 'Union Territory',
    districts: [
      {
        name: 'Chandigarh',
        cities: [{ name: 'Chandigarh', coordinates: { lat: 30.7333, lng: 76.7794 } }],
      },
    ],
  },
  {
    code: 'DN',
    name: 'Dadra and Nagar Haveli and Daman and Diu',
    type: 'Union Territory',
    districts: [
      {
        name: 'Dadra and Nagar Haveli',
        cities: [{ name: 'Silvassa', coordinates: { lat: 20.2738, lng: 73.0196 } }],
      },
      {
        name: 'Daman',
        cities: [{ name: 'Daman', coordinates: { lat: 20.3974, lng: 72.8328 } }],
      },
    ],
  },
  {
    code: 'DL',
    name: 'Delhi',
    type: 'Union Territory',
    districts: [
      {
        name: 'New Delhi',
        cities: [{ name: 'New Delhi', coordinates: { lat: 28.6139, lng: 77.209 } }],
      },
      {
        name: 'South Delhi',
        cities: [{ name: 'Saket', coordinates: { lat: 28.5245, lng: 77.2066 } }],
      },
      {
        name: 'Central Delhi',
        cities: [{ name: 'Daryaganj', coordinates: { lat: 28.6448, lng: 77.241 } }],
      },
    ],
  },
  {
    code: 'JK',
    name: 'Jammu and Kashmir',
    type: 'Union Territory',
    districts: [
      {
        name: 'Srinagar',
        cities: [{ name: 'Srinagar', coordinates: { lat: 34.0837, lng: 74.7973 } }],
      },
      {
        name: 'Jammu',
        cities: [{ name: 'Jammu', coordinates: { lat: 32.7266, lng: 74.857 } }],
      },
    ],
  },
  {
    code: 'LA',
    name: 'Ladakh',
    type: 'Union Territory',
    districts: [
      {
        name: 'Leh',
        cities: [{ name: 'Leh', coordinates: { lat: 34.1526, lng: 77.5771 } }],
      },
      {
        name: 'Kargil',
        cities: [{ name: 'Kargil', coordinates: { lat: 34.5539, lng: 76.1349 } }],
      },
    ],
  },
  {
    code: 'LD',
    name: 'Lakshadweep',
    type: 'Union Territory',
    districts: [
      {
        name: 'Lakshadweep',
        cities: [{ name: 'Kavaratti', coordinates: { lat: 10.5593, lng: 72.6358 } }],
      },
    ],
  },
  {
    code: 'PY',
    name: 'Puducherry',
    type: 'Union Territory',
    districts: [
      {
        name: 'Puducherry',
        cities: [{ name: 'Puducherry', coordinates: { lat: 11.9416, lng: 79.8083 } }],
      },
      {
        name: 'Karaikal',
        cities: [{ name: 'Karaikal', coordinates: { lat: 10.9254, lng: 79.838 } }],
      },
    ],
  },
];

export const ALL_INDIAN_STATES_AND_UT_NAMES: string[] = INDIA_STATES_AND_UTS.map((s) => s.name);
